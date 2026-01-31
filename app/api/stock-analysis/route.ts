import { NextResponse } from 'next/server';
import yahooFinance from 'yahoo-finance2';

// --- Technical Analysis Helpers ---

function calculateSMA(data: number[], period: number): number[] {
    const sma = [];
    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            sma.push(NaN); // Not enough data
            continue;
        }
        const slice = data.slice(i - period + 1, i + 1);
        const sum = slice.reduce((a, b) => a + b, 0);
        sma.push(sum / period);
    }
    return sma;
}

function calculateEMA(data: number[], period: number): number[] {
    const k = 2 / (period + 1);
    const ema = [data[0]]; // Start with first price (approximation)
    for (let i = 1; i < data.length; i++) {
        const prev = ema[i - 1];
        const curr = data[i];
        ema.push(curr * k + prev * (1 - k));
    }
    return ema;
}

function calculateRSI(data: number[], period: number = 14): number[] {
    if (data.length < period) return new Array(data.length).fill(NaN);

    const rsi = [];
    let gains = 0;
    let losses = 0;

    // First period avg
    for (let i = 1; i <= period; i++) {
        const change = data[i] - data[i - 1];
        if (change > 0) gains += change;
        else losses -= change;
    }

    let avgGain = gains / period;
    let avgLoss = losses / period;

    // Fill initial NaNs 
    for (let i = 0; i < period; i++) rsi.push(NaN);

    // First RSI
    let rs = avgGain / (avgLoss || 1);
    rsi.push(100 - (100 / (1 + rs)));

    // Subsequent periods
    for (let i = period + 1; i < data.length; i++) {
        const change = data[i] - data[i - 1];
        const gain = change > 0 ? change : 0;
        const loss = change < 0 ? -change : 0;

        avgGain = (avgGain * (period - 1) + gain) / period;
        avgLoss = (avgLoss * (period - 1) + loss) / period;

        rs = avgGain / (avgLoss || 1);
        rsi.push(100 - (100 / (1 + rs)));
    }
    return rsi;
}

function calculateMACD(data: number[]) {
    const fastPeriod = 12;
    const slowPeriod = 26;
    const signalPeriod = 9;

    const fastEMA = calculateEMA(data, fastPeriod);
    const slowEMA = calculateEMA(data, slowPeriod);

    const macdLine = fastEMA.map((f, i) => f - slowEMA[i]);
    const signalLine = calculateEMA(macdLine, signalPeriod);
    const histogram = macdLine.map((m, i) => m - signalLine[i]);

    return { macdLine, signalLine, histogram };
}

// --- API Handler ---

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const symbol = searchParams.get('symbol');

    if (!symbol) {
        return NextResponse.json({ error: 'Symbol is required' }, { status: 400 });
    }

    // Map common Chinese terms
    const termMap: { [key: string]: string } = {
        '黄金': 'GC=F',
        '金': 'GC=F',
        '白银': 'SI=F',
        '铜': 'HG=F',
    };
    const finalSymbol = termMap[symbol] || symbol;

    try {
        // Instantiate YF
        // @ts-ignore
        let yf = yahooFinance.default || yahooFinance;
        if (typeof yf === 'function') {
            yf = new yf();
        }

        // --- 1. Long Term Query (1 Year for MA200) ---
        const startDateLong = new Date();
        startDateLong.setDate(startDateLong.getDate() - 365); // Changed from 180 to 365

        const queryOptionsLong = {
            period1: startDateLong,
            interval: '1d' as const
        };

        // --- 2. Short Term Query (5 Days, 2 Minute) ---
        const startDateShort = new Date();
        startDateShort.setDate(startDateShort.getDate() - 5);

        const queryOptionsShort = {
            period1: startDateShort,
            interval: '2m' as const // Granular data for short-term analysis
        };

        // Run in parallel
        let resultLong, resultShort;

        try {
            resultLong = await yf.chart(finalSymbol, queryOptionsLong);
        } catch (e: any) {
            throw new Error(`Failed to fetch long term data: ${e.message}`);
        }

        try {
            resultShort = await yf.chart(finalSymbol, queryOptionsShort);
        } catch (e) {
            console.warn("Short term data fetch failed, continuing with long term only", e);
            resultShort = { quotes: [] }; // Fallback
        }

        // Process Long Term (Standard)
        const quotesLong = resultLong.quotes || [];
        const closesLong = quotesLong.map((q: any) => q.close).filter((c: any) => typeof c === 'number');

        if (closesLong.length === 0) {
            return NextResponse.json({ error: 'No data found' }, { status: 404 });
        }

        // --- ENHANCED ANALYSIS LOGIC ---

        // 1. Calculations
        const ma50Array = calculateSMA(closesLong, 50);
        const ma200Array = calculateSMA(closesLong, 200);
        const rsiArray = calculateRSI(closesLong, 14);
        const { macdLine, signalLine, histogram } = calculateMACD(closesLong);

        const lastIndex = closesLong.length - 1;
        const currentPrice = resultLong.meta.regularMarketPrice || closesLong[lastIndex];

        // Ensure we have valid values
        const currentMA50 = ma50Array[lastIndex] || 0;
        const currentMA200 = ma200Array[lastIndex] || 0;
        const currentRSI = rsiArray[lastIndex] || 50;
        const currentMACD = macdLine[lastIndex] || 0;
        const currentHist = histogram[lastIndex] || 0;
        const prevHist = histogram[lastIndex - 1] || 0;

        // --- WEIGHTED ENSEMBLE SCORING ---
        // We separate analysis into Short-Term (Aggressive) and Long-Term (Conservative) components
        // Heavy weighting on Short-Term (70%) per user request for "recent data impact"

        let shortTermScore = 0; // Range -10 to +10
        let longTermScore = 0;  // Range -10 to +10
        let observationLog: string[] = [];

        // --- A. Short-Term Analysis (Weight 70%) ---
        // Components: RSI, MACD Histogram (Momentum), Recent Price Action

        // 1. RSI (Reversal indicator)
        if (currentRSI > 70) {
            shortTermScore -= 3; // Overbought
            observationLog.push(`RSI进入超买区 (${currentRSI.toFixed(1)}) -> 存在回调风险。`);
        } else if (currentRSI < 30) {
            shortTermScore += 3; // Oversold
            observationLog.push(`RSI进入超卖区 (${currentRSI.toFixed(1)}) -> 存在反弹机会。`);
        } else if (currentRSI > 50) {
            shortTermScore += 1;
        } else {
            shortTermScore -= 1;
        }

        // 2. MACD Histogram (Momentum speed)
        if (currentHist > 0) {
            if (currentHist > prevHist) {
                shortTermScore += 4; // Growing Bullish Momentum
                observationLog.push("MACD 上涨动能持续增强。");
            } else {
                shortTermScore += 2; // Bullish but waning
                observationLog.push("MACD 虽为正值但动能有所减弱。");
            }
        } else {
            if (currentHist < prevHist) {
                shortTermScore -= 4; // Growing Bearish Momentum
                observationLog.push("MACD 下跌动能持续增强。");
            } else {
                shortTermScore -= 2; // Bearish but waning
                observationLog.push("MACD 虽为负值但动能有所减弱。");
            }
        }

        // 3. Recent 5-Day Trend (Slope)
        // Simple approximation: Compare today vs 5 days ago
        const price5DaysAgo = closesLong[Math.max(0, lastIndex - 5)];
        const shortTermReturn = (currentPrice - price5DaysAgo) / price5DaysAgo;
        if (shortTermReturn > 0.02) { // > 2% gain
            shortTermScore += 3;
            observationLog.push("近5日买盘强劲，涨幅明显。");
        } else if (shortTermReturn < -0.02) {
            shortTermScore -= 3;
            observationLog.push("近5日抛压沉重，跌幅明显。");
        }

        // --- B. Long-Term Analysis (Weight 30%) ---
        // Components: Golden Cross, Price vs MA200

        // 1. Golden/Death Cross (MA50 vs MA200)
        // Check if MA50 and MA200 are valid (not NaN or 0)
        if (!currentMA50 || !currentMA200 || isNaN(currentMA50) || isNaN(currentMA200)) {
            // Not enough data for MA200, neutral score
            longTermScore += 0;
        } else {
            if (currentMA50 > currentMA200) {
                longTermScore += 5;
                observationLog.push("长期均线金叉确立 (MA50 > MA200)。");
            } else {
                longTermScore -= 5;
                observationLog.push("长期均线死叉形成 (MA50 < MA200)。");
            }

            // 2. Price vs MA200 (Major Trend)
            if (currentPrice > currentMA200) {
                longTermScore += 5;
            } else {
                longTermScore -= 5;
            }
        }

        // --- C. Final Weighted Calculation ---
        const clamp = (num: number) => Math.min(10, Math.max(-10, num));
        const finalShort = clamp(shortTermScore);
        const finalLong = clamp(longTermScore);

        // WEIGHTING: 70% Short, 30% Long
        const weightedScore = (finalShort * 0.7) + (finalLong * 0.3);

        // --- D. Generate Signals ---
        let signal: "STRONG BUY" | "BUY" | "SELL" | "STRONG SELL" | "HOLD" = "HOLD";

        if (weightedScore >= 5) signal = "STRONG BUY";
        else if (weightedScore >= 2) signal = "BUY";
        else if (weightedScore <= -5) signal = "STRONG SELL";
        else if (weightedScore <= -2) signal = "SELL";
        else signal = "HOLD";

        // Generate Summary
        const priceStr = currentPrice.toFixed(2);
        let summary = `当前价格: ${priceStr}。 AI 加权评分: ${weightedScore.toFixed(1)}/10。 `;
        summary += `市场主导因素: ${Math.abs(finalShort) > Math.abs(finalLong) ? "短期波动" : "长期趋势"}。 `;

        // Add top 2 impactful observations
        summary += observationLog.slice(0, 2).join(" ");

        // Details object for frontend
        const details = {
            rsiStatus: currentRSI.toFixed(1),
            macdStatus: currentHist > 0 ? "正向 (多头)" : "负向 (空头)",
            trend: weightedScore > 0 ? "看涨" : "看跌",
            shortTermScore: finalShort,
            longTermScore: finalLong
        };

        const historyLong = quotesLong.map((quote: any, index: number) => ({
            date: quote.date,
            close: quote.close,
            ma50: ma50Array[index] || null, // UI can display MA50
            ma200: ma200Array[index] || null, // UI can display MA200
        })).filter((d: any) => d.close !== null);

        // Process Short Term
        const quotesShort = resultShort.quotes || [];
        const historyShort = quotesShort.map((quote: any) => ({
            date: quote.date,
            close: quote.close,
            volume: quote.volume
        })).filter((d: any) => d.close !== null);

        return NextResponse.json({
            symbol: resultLong.meta.symbol,
            currentPrice: currentPrice,
            analysis: {
                signal,
                summary,
                details,
                ma50: currentMA50,
                ma200: currentMA200,
                rsi: currentRSI,
                macd: currentMACD || 0
            },
            historyLong,
            historyShort
        });

    } catch (error: any) {
        console.error("API Error:", error);
        return NextResponse.json({ error: error.message || 'Analysis failed' }, { status: 500 });
    }
}

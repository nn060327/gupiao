import { NextResponse } from 'next/server';
import yahooFinance from 'yahoo-finance2';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query');

    if (!query) {
        return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    try {
        // Instantiate YF
        // @ts-ignore
        let yf = yahooFinance.default || yahooFinance;
        if (typeof yf === 'function') {
            yf = new yf();
        }

        // Direct search without translation
        // yahooFinance.search works well for codes like "601899" or "AAPL"
        const searchResult = await yf.search(query, { newsCount: 0, quotesCount: 10 });

        // Filter valid types
        const candidates = searchResult.quotes.filter((q: any) =>
            q.symbol && ['EQUITY', 'ETF', 'FUTURE', 'INDEX', 'CURRENCY', 'MUTUALFUND'].includes(q.quoteType)
        );

        if (candidates.length === 0) {
            return NextResponse.json({ results: [] });
        }

        const symbols = candidates.map((c: any) => c.symbol);

        // Suppress validation errors
        const quotes = await yf.quote(symbols, { validateResult: false });

        const results = quotes.map((q: any) => ({
            symbol: q.symbol,
            shortName: q.shortName || q.longName || q.symbol,
            quoteType: q.quoteType,
            regularMarketVolume: q.regularMarketVolume || 0,
            regularMarketPrice: q.regularMarketPrice,
            currency: q.currency,
            exchange: q.exchange || ''
        }));

        // Sort by Volume
        results.sort((a: any, b: any) => b.regularMarketVolume - a.regularMarketVolume);

        return NextResponse.json({ results: results });

    } catch (error: any) {
        console.error("Search API Error:", error);
        return NextResponse.json({ error: error.message || 'Search failed' }, { status: 500 });
    }
}

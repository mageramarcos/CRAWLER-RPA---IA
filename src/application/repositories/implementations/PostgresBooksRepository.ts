import { getPool, getClient, closePool } from "@clients/pg";
import type { IBook, IScrapeResult } from "@entities/IBook";
import type { IBooksRepository } from "@repositories/IBooksRepository";
import { logger } from "@utils/logger";

export class PostgresBooksRepository implements IBooksRepository {
  async save(books: IBook[], _result: IScrapeResult): Promise<void> {
    const pool = getPool();

    await pool.query(`
      CREATE TABLE IF NOT EXISTS books (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        price NUMERIC(10, 2),
        currency VARCHAR(3) DEFAULT 'GBP',
        rating INTEGER CHECK (rating >= 0 AND rating <= 5),
        availability TEXT,
        thumbnail TEXT,
        url TEXT,
        scraped_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    const client = await getClient();
    try {
      await client.query("BEGIN");
      for (const book of books) {
        await client.query(
          `INSERT INTO books (title, price, currency, rating, availability, thumbnail, url)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT DO NOTHING`,
          [book.title, book.price, book.currency, book.rating, book.availability, book.thumbnail, book.url]
        );
      }
      await client.query("COMMIT");
      logger.info(`Inserted ${books.length} books into database`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await closePool();
  }
}

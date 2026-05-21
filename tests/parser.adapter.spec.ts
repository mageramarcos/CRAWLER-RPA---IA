import { describe, it, expect } from "vitest";
import { CheerioHTMLParser } from "../src/application/adapters/implementations/CheerioHTMLParser";

const makeBookHTML = (overrides: Partial<{
  title: string;
  price: string;
  rating: string;
  availability: string;
  imgSrc: string;
  href: string;
}> = {}) => `
<article class="product_pod">
  <div class="image_container">
    <a href="${overrides.href ?? "the-grand-design_405/catalogue/page-1.html"}">
      <img src="${overrides.imgSrc ?? "media/cache/2e/2e981a2b0e9234567abc123d.jpg"}" class="thumbnail" alt="...">
    </a>
  </div>
  <p class="star-rating ${overrides.rating ?? "Three"}"></p>
  <h3><a href="..." title="${overrides.title ?? "The Grand Design"}">${overrides.title ?? "The Grand Design"}</a></h3>
  <div class="product_price">
    <p class="price_color">${overrides.price ?? "£13.76"}</p>
    <p class="instock availability"><i class="icon-ok"></i> ${overrides.availability ?? "In stock"}</p>
  </div>
</article>`;

describe("CheerioHTMLParser", () => {
  const parser = new CheerioHTMLParser();

  describe("parseBooks", () => {
    it("extracts all fields from a valid book element", () => {
      const html = `<div class="container">${makeBookHTML()}</div>`;
      const books = parser.parseBooks(html);

      expect(books).toHaveLength(1);
      expect(books[0].title).toBe("The Grand Design");
      expect(books[0].price).toBe(13.76);
      expect(books[0].currency).toBe("GBP");
      expect(books[0].rating).toBe(3);
      expect(books[0].availability).toBe("In stock");
      expect(books[0].thumbnail).toContain("media/cache/2e/");
      expect(books[0].url).toContain("the-grand-design_405");
    });

    it("handles missing title gracefully", () => {
      const html = `<article class="product_pod">
        <div class="image_container"><a href="x"><img src="x.jpg"></a></div>
        <p class="star-rating Three"></p>
        <h3><a href="x">Some Book</a></h3>
        <div class="product_price"><p class="price_color">£10.00</p><p class="availability">In stock</p></div>
      </article>`;
      const books = parser.parseBooks(html);
      expect(books[0].title).toBe("Unknown Title");
    });

    it("parses all ratings correctly", () => {
      const ratings = ["One", "Two", "Three", "Four", "Five"];
      for (let i = 0; i < ratings.length; i++) {
        const html = makeBookHTML({ rating: ratings[i], title: `Book ${i + 1}` });
        const books = parser.parseBooks(html);
        expect(books[0].rating).toBe(i + 1);
      }
    });

    it("parses multiple books", () => {
      const html = `
        ${makeBookHTML({ title: "Book A", price: "£10.00", rating: "Four" })}
        ${makeBookHTML({ title: "Book B", price: "£20.00", rating: "Five" })}
        ${makeBookHTML({ title: "Book C", price: "£30.00", rating: "Two" })}
      `;

      const books = parser.parseBooks(html);
      expect(books).toHaveLength(3);
      expect(books[0].title).toBe("Book A");
      expect(books[1].price).toBe(20);
      expect(books[2].rating).toBe(2);
    });

    it("returns empty array for empty HTML", () => {
      const books = parser.parseBooks("");
      expect(books).toHaveLength(0);
    });
  });

  describe("hasNextPage", () => {
    it("detects next page link", () => {
      const html = '<ul class="pager"><li class="next"><a href="page-2.html">next</a></li></ul>';
      expect(parser.hasNextPage(html)).toBe(true);
    });

    it("returns false when no next link", () => {
      expect(parser.hasNextPage("<ul></ul>")).toBe(false);
    });
  });

  describe("getTotalPages", () => {
    it("extracts total from current page indicator", () => {
      const html = '<li class="current">Page 1 of 50</li>';
      expect(parser.getTotalPages(html)).toBe(50);
    });

    it("returns 0 when no indicator found", () => {
      expect(parser.getTotalPages("<ul></ul>")).toBe(0);
    });
  });
});

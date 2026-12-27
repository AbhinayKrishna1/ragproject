// Builds a minimal, valid multi-page PDF so tests need no binary fixtures.
export function buildPdf(pages) {
  const objects = [];
  const add = (body) => objects.push(body);

  add("<< /Type /Catalog /Pages 2 0 R >>");
  const firstPageObject = 4;
  const kids = pages.map((_, index) => `${firstPageObject + index * 2} 0 R`).join(" ");
  add(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");

  pages.forEach((lines, index) => {
    const contentObject = firstPageObject + index * 2 + 1;
    add(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObject} 0 R ` +
        "/Resources << /Font << /F1 3 0 R >> >> >>",
    );
    const text = lines
      .map((line, row) => `BT /F1 12 Tf 50 ${740 - row * 18} Td (${line.replace(/[()\\]/g, "")}) Tj ET`)
      .join("\n");
    add(`<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`);
  });

  let output = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(output));
    output += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = Buffer.byteLength(output);
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) output += `${String(offset).padStart(10, "0")} 00000 n \n`;
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(output, "latin1");
}

export const policyPdf = (name = "hr-policy.pdf") => ({
  name,
  mimeType: "application/pdf",
  buffer: buildPdf([
    [
      "Annual leave policy.",
      "Employees receive twenty days of annual leave each year.",
      "Unused annual leave can be carried forward for one year.",
    ],
    [
      "Travel policy.",
      "Travel expenses require written manager approval before booking.",
      "International flights must use the approved vendor.",
    ],
  ]),
});

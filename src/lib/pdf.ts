/** Minimal dependency-free PDF generator for text documents (invoices, labels, demo documents). */
export function simplePdf(title: string, lines: string[]): Buffer {
  const clean = (s: string) => s.replace(/[\\()]/g, (c) => "\\" + c).replace(/[^\x20-\x7E]/g, "-");
  const parts: string[] = [];
  parts.push("0.043 0.122 0.227 rg 0 782 595 60 re f");
  parts.push("BT /F2 20 Tf 1 1 1 rg 40 805 Td (MERIDANCARGO) Tj ET");
  parts.push(`BT /F2 16 Tf 0 0 0 rg 40 745 Td (${clean(title)}) Tj ET`);
  let y = 715;
  for (const l of lines) {
    const bold = l.startsWith("**");
    const text = bold ? l.slice(2) : l;
    parts.push(`BT /${bold ? "F2" : "F1"} 10 Tf 0 0 0 rg 40 ${y} Td (${clean(text)}) Tj ET`);
    y -= 16;
    if (y < 50) break;
  }
  parts.push("BT /F1 8 Tf 0.4 0.4 0.4 rg 40 30 Td (Meridancargo - Global Shipping. Local Expertise.) Tj ET");
  const content = parts.join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 6 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}

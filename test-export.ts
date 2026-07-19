import * as XLSX from "xlsx-js-style";

console.log("XLSX keys:", Object.keys(XLSX));
const wb = XLSX.utils.book_new();
const ws = XLSX.utils.aoa_to_sheet([["Test"]]);
XLSX.utils.book_append_sheet(wb, ws, "TestSheet");
const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
console.log("Success! Buffer length:", buf.length);

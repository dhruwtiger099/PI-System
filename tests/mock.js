// Test double for the bound spreadsheet. Google evaluates the real array formulas.
const tables = Object.fromEntries(
  Object.entries(HEAD_).map(([n, h]) => [n, [h.split("|")]]),
);
const SpreadsheetApp = {
  flush() {},
  openById(id) { if(id!==BOOK_)throw Error("Wrong sheet");
    return {
      getId: () => BOOK_,
      getSheetByName(n) {
        const table = tables[n];
        if (!table) return null;
        return {
          getLastRow: () => table.length,
          getMaxRows: () => 1000,
          getRange(row, col, height, width) {
            return {
              getValues: () =>
                table
                  .slice(row - 1, row - 1 + height)
                  .map((r) =>
                    Array.from({ length: width }, (_, i) => r[i] ?? ""),
                  ),
              setNumberFormats() {},
              setValues([r]) {
                const target = table[row - 1] || (table[row - 1] = []);
                r.forEach((v, idx) => {
                  target[col - 1 + idx] = v;
                });
              },
            };
          },
        };
      },
    };
  },
};
const LockService = {
  getScriptLock: () => ({ waitLock() {}, releaseLock() {} }),
};
const DriveApp = {
  createFile: (blob) => ({
    getUrl: () => "https://drive.google.com/file/d/" + blob.name + "/view",
  }),
};
const Utilities = {
  DigestAlgorithm: { SHA_256: 1 },
  computeDigest: (_, s) => s,
  base64EncodeWebSafe: (s) => s,
  base64Decode: (s) => s,
  newBlob: (bytes, type, name) => ({ bytes, type, name }),
  parseDate: (d) => new Date(d + "T12:00:00Z"),
  formatDate: (d) => d.toISOString().slice(0, 10),
};

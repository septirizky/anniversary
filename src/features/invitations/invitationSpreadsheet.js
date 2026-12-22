const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 500;
const MAX_UNPACKED_BYTES = 20 * 1024 * 1024;

function parseCsv(text) {
  const input = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field.length === 0) quoted = true;
    else if (char === ',') { row.push(field); field = ''; }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += char;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function normalizeZipPath(path) {
  const parts = [];
  for (const part of path.replaceAll('\\', '/').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Browser ini belum mendukung pembacaan Excel. Gunakan Chrome/Edge terbaru atau file CSV.');
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const reader = stream.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_UNPACKED_BYTES) { await reader.cancel(); throw new Error('Workbook Excel berukuran terlalu besar setelah dibuka.'); }
      chunks.push(value);
    }
    const output = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.byteLength; }
    return output;
  } catch {
    throw new Error('Isi Excel tidak dapat dibaca. Pastikan file berformat .xlsx dan tidak rusak.');
  }
}

async function readZipEntries(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65_557); offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) { end = offset; break; }
  }
  if (end < 0) throw new Error('File bukan workbook Excel .xlsx yang valid.');
  const entries = view.getUint16(end + 10, true);
  if (entries > 200) throw new Error('Workbook memiliki terlalu banyak bagian. Simpan ulang sebagai workbook sederhana.');
  const centralStart = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  const files = new Map();
  let cursor = centralStart;
  let totalUnpacked = 0;
  for (let i = 0; i < entries; i += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('Struktur workbook Excel tidak valid.');
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    if (compressedSize > MAX_FILE_BYTES) throw new Error('Workbook terlalu besar untuk diproses.');
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error('Struktur workbook Excel tidak valid.');
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
    const requiredPart = /^(xl\/workbook\.xml|xl\/_rels\/workbook\.xml\.rels|xl\/sharedStrings\.xml|xl\/worksheets\/[^/]+\.xml)$/.test(name);
    if (requiredPart) {
      let content;
      if (method === 0) content = compressed;
      else if (method === 8) content = await inflateRaw(compressed);
      else throw new Error('Metode kompresi workbook ini belum didukung. Simpan ulang sebagai .xlsx standar.');
      totalUnpacked += content.byteLength;
      if (totalUnpacked > MAX_UNPACKED_BYTES) throw new Error('Workbook Excel berukuran terlalu besar setelah dibuka.');
      files.set(name, new TextDecoder().decode(content));
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

function parseXml(xml, description) {
  const document = new DOMParser().parseFromString(xml || '', 'application/xml');
  if (!xml || document.querySelector('parsererror')) throw new Error(`Bagian ${description} pada workbook tidak valid.`);
  return document;
}

function textContent(element) {
  return [...element.getElementsByTagNameNS('*', 't')].map((part) => part.textContent || '').join('');
}

async function parseXlsx(file) {
  const files = await readZipEntries(await file.arrayBuffer());
  const workbook = parseXml(files.get('xl/workbook.xml'), 'workbook');
  const sheet = workbook.getElementsByTagNameNS('*', 'sheet')[0];
  if (!sheet) throw new Error('Workbook tidak memiliki worksheet.');
  const relationshipId = sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sheet.getAttribute('r:id');
  const relationships = parseXml(files.get('xl/_rels/workbook.xml.rels'), 'relasi worksheet');
  const relation = [...relationships.getElementsByTagNameNS('*', 'Relationship')].find((item) => item.getAttribute('Id') === relationshipId);
  if (!relation) throw new Error('Worksheet pertama tidak dapat ditemukan.');
  const relationTarget = relation.getAttribute('Target');
  const sheetPath = normalizeZipPath(relationTarget.startsWith('/') ? relationTarget.slice(1) : `xl/${relationTarget}`);
  const worksheet = parseXml(files.get(sheetPath), 'worksheet');
  const sharedXml = files.get('xl/sharedStrings.xml');
  const sharedStrings = sharedXml
    ? [...parseXml(sharedXml, 'shared strings').getElementsByTagNameNS('*', 'si')].map(textContent)
    : [];
  const data = worksheet.getElementsByTagNameNS('*', 'sheetData')[0];
  if (!data) throw new Error('Worksheet tidak berisi data.');
  const rows = [];
  for (const rowElement of data.children) {
    if (rowElement.localName !== 'row') continue;
    const rowNumber = Number(rowElement.getAttribute('r')) || rows.length + 1;
    if (rowNumber > MAX_ROWS + 1) throw new Error(`File hanya boleh berisi maksimal ${MAX_ROWS} baris data.`);
    const row = [];
    for (const cell of rowElement.children) {
      if (cell.localName !== 'c') continue;
      const reference = cell.getAttribute('r') || '';
      const columnName = reference.match(/^[A-Z]+/)?.[0];
      if (!columnName) continue;
      let column = 0;
      for (const char of columnName) column = column * 26 + char.charCodeAt(0) - 64;
      const cellType = cell.getAttribute('t');
      const valueNode = cell.getElementsByTagNameNS('*', 'v')[0];
      const value = valueNode?.textContent ?? '';
      // Formulas (e.g. a "No" column filled with =A2+1): use the value Excel saved with it.
      if (cellType === 's') row[column - 1] = sharedStrings[Number(value)] ?? '';
      else if (cellType === 'inlineStr') row[column - 1] = textContent(cell.getElementsByTagNameNS('*', 'is')[0] || cell);
      else if (cellType === 'str' || cellType === 'e') row[column - 1] = value;
      else if (value !== '') row[column - 1] = Number.isFinite(Number(value)) ? Number(value) : value;
    }
    rows[rowNumber - 1] = row;
  }
  return rows;
}

const headerKey = (value) => String(value ?? '').trim().toLocaleLowerCase('id-ID').replace(/[\s_./()-]+/g, '');
const nameHeaders = new Set(['nama', 'namapenerima', 'namalengkap', 'namatamu', 'name', 'recipientname']);
const phoneHeaders = new Set(['nomortelepon', 'nomortelp', 'telepon', 'nomorhp', 'nomorhandphone', 'nohandphone', 'handphone', 'notelpon', 'notelp', 'nohp', 'wa', 'nowa', 'whatsapp', 'nowhatsapp', 'nomorwhatsapp', 'phone', 'recipientphone']);
const countHeaders = new Set(['jumlah', 'jumlahorang', 'jumlahtamu', 'jumlahundangan', 'pax', 'kuota']);
const noteHeaders = new Set(['keterangan', 'ket', 'jabatan', 'catatan', 'note']);
const senderHeaders = new Set(['pengirimanundangan', 'pengirimundangan', 'pengirim', 'dikirimoleh', 'pic']);
export const MAX_PARTY_SIZE = 10;
const findColumn = (header, names) => header.findIndex((cell) => names.has(headerKey(cell)));
const cellText = (value) => (value == null ? '' : String(value).trim());

// Excel often stores phone numbers as numbers, which drops the leading 0 (81234… -> 081234…).
function phoneText(value) {
  if (typeof value === 'number') {
    const digits = String(Math.round(value));
    return digits.startsWith('8') ? `0${digits}` : digits;
  }
  return cellText(value);
}

// Columns: Nama, WhatsApp, Jumlah, Keterangan, Pengirim Undangan (others such as "No" are ignored).
export async function parseInvitationSpreadsheet(file) {
  if (!file) throw new Error('Pilih file Excel terlebih dahulu.');
  if (file.size > MAX_FILE_BYTES) throw new Error('Ukuran file maksimal 5 MB.');
  const extension = file.name.split('.').pop()?.toLowerCase();
  let rows;
  if (extension === 'xlsx') rows = await parseXlsx(file);
  else if (extension === 'csv') rows = parseCsv(await file.text());
  else throw new Error('Gunakan file Excel .xlsx atau .csv. File .xls lama belum didukung.');
  const header = rows.find((row) => row?.some((cell) => String(cell ?? '').trim()));
  if (!header) throw new Error('File belum memiliki baris judul kolom.');
  const nameIndex = findColumn(header, nameHeaders);
  const phoneIndex = findColumn(header, phoneHeaders);
  const countIndex = findColumn(header, countHeaders);
  const noteIndex = findColumn(header, noteHeaders);
  const senderIndex = findColumn(header, senderHeaders);
  if (nameIndex < 0 || countIndex < 0) throw new Error('Kolom wajib: Nama dan Jumlah. Kolom WhatsApp, Keterangan, dan Pengirim Undangan opsional (lihat template).');

  const headerIndex = rows.indexOf(header);
  const invitations = [];
  const errors = [];
  for (let index = headerIndex + 1; index < rows.length; index += 1) {
    const row = rows[index] || [];
    const recipientName = cellText(row[nameIndex]);
    const recipientPhone = phoneIndex < 0 ? '' : phoneText(row[phoneIndex]);
    const rawCount = cellText(row[countIndex]);
    if (!recipientName && !recipientPhone && !rawCount) continue;
    const rowNumber = index + 1;
    const attendeeLimit = Number(rawCount);
    const note = noteIndex < 0 ? '' : cellText(row[noteIndex]);
    const sentBy = senderIndex < 0 ? '' : cellText(row[senderIndex]);
    if (recipientName.length < 2 || recipientName.length > 120) errors.push(`Baris ${rowNumber}: nama harus berisi 2–120 karakter.`);
    else if (recipientPhone && (recipientPhone.length < 6 || recipientPhone.length > 30)) errors.push(`Baris ${rowNumber}: nomor WhatsApp harus berisi 6–30 karakter (atau dikosongkan).`);
    else if (!Number.isInteger(attendeeLimit) || attendeeLimit < 1 || attendeeLimit > MAX_PARTY_SIZE) errors.push(`Baris ${rowNumber}: Jumlah harus angka 1–${MAX_PARTY_SIZE}.`);
    else if (note.length > 200) errors.push(`Baris ${rowNumber}: Keterangan maksimal 200 karakter.`);
    else if (sentBy.length > 80) errors.push(`Baris ${rowNumber}: Pengirim Undangan maksimal 80 karakter.`);
    else invitations.push({ recipientName, recipientPhone, attendeeLimit, note, sentBy });
  }
  if (errors.length) throw new Error(`${errors.slice(0, 8).join(' ')}${errors.length > 8 ? ` Dan ${errors.length - 8} kesalahan lain.` : ''}`);
  if (!invitations.length) throw new Error('Tidak ada baris undangan yang dapat diimpor.');
  if (invitations.length > MAX_ROWS) throw new Error(`Maksimal ${MAX_ROWS} undangan dalam satu batch.`);
  return invitations;
}

export function invitationResultsCsv(invitations) {
  const quote = (value) => {
    let text = String(value ?? '');
    if (/^[\t\r\n ]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return [
    ['Nama penerima', 'Nomor WhatsApp', 'Jumlah', 'Keterangan', 'Pengirim undangan', 'Kode undangan', 'Link undangan'],
    ...invitations.map((item) => [item.recipientName, item.recipientPhone, item.attendeeLimit, item.note, item.sentBy, item.invitationCode, item.url]),
  ].map((row) => row.map(quote).join(',')).join('\r\n');
}

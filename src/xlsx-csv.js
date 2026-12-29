// Offline CSV / TSV / Bulk Paste & Native .XLSX Parser + E.164 Phone Normalization
(function (global) {
  'use strict';

  function normalizePhone(raw, defaultCountryCode) {
    const cc = String(defaultCountryCode || '91').replace(/\D/g, '') || '91';
    let s = String(raw ?? '').trim();
    if (!s) return { valid: false, digits: '', display: '', reason: 'Empty phone' };

    // Handle Excel scientific notation strings if passed directly
    if (/^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/.test(s)) {
      const n = Number(s);
      if (Number.isFinite(n)) s = String(Math.round(n));
    }

    const hadPlus = s.startsWith('+');
    let digits = s.replace(/\D/g, '');
    if (!digits) return { valid: false, digits: '', display: s, reason: 'No digits found' };

    if (digits.startsWith('00') && digits.length > 10) {
      digits = digits.slice(2);
    }

    if (!hadPlus) {
      if (digits.length === 11 && digits.startsWith('0')) {
        digits = cc + digits.slice(1);
      } else if (digits.length === 10) {
        digits = cc + digits;
      }
    }

    if (digits.length < 8 || digits.length > 15) {
      return { valid: false, digits, display: '+' + digits, reason: `Length ${digits.length} out of range (8-15)` };
    }

    return { valid: true, digits, display: '+' + digits, reason: '' };
  }

  function parseDelimitedText(text, delimiter) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          row.push(cell.trim());
          cell = '';
        } else if (ch === '\r') {
          if (clean[i + 1] === '\n') i++;
          row.push(cell.trim());
          if (row.some((c) => c !== '')) rows.push(row);
          row = [];
          cell = '';
        } else if (ch === '\n') {
          row.push(cell.trim());
          if (row.some((c) => c !== '')) rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    row.push(cell.trim());
    if (row.some((c) => c !== '')) rows.push(row);
    return rows;
  }

  function detectDelimiter(text) {
    const firstLine = (String(text || '').split(/\r?\n/)[0] || '');
    const tabs = (firstLine.match(/\t/g) || []).length;
    const commas = (firstLine.match(/,/g) || []).length;
    const semis = (firstLine.match(/;/g) || []).length;
    if (tabs >= commas && tabs >= semis && tabs > 0) return '\t';
    if (semis > commas && semis > 0) return ';';
    return ',';
  }

  function parseBulkTextLines(text, defaultCC) {
    const lines = String(text || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const parsed = [];
    for (const line of lines) {
      let parts;
      if (line.includes('\t')) parts = line.split('\t');
      else if (line.includes(',')) parts = line.split(',');
      else if (line.includes(';')) parts = line.split(';');
      else parts = [line];

      parts = parts.map((p) => p.trim());
      let phoneRaw = '';
      let name = '';
      let group = '';
      let custom1 = '';

      if (parts.length === 1) {
        phoneRaw = parts[0];
      } else {
        // Detect which of col 0 or col 1 looks like a phone number
        const d0 = parts[0].replace(/\D/g, '');
        const d1 = parts[1].replace(/\D/g, '');
        if (d0.length >= 8 && d1.length < 8) {
          phoneRaw = parts[0];
          name = parts[1] || '';
          group = parts[2] || '';
          custom1 = parts[3] || '';
        } else {
          name = parts[0] || '';
          phoneRaw = parts[1] || '';
          group = parts[2] || '';
          custom1 = parts[3] || '';
        }
      }

      const norm = normalizePhone(phoneRaw, defaultCC);
      parsed.push({
        name: name || 'Friend',
        phoneRaw,
        phone: norm.digits,
        displayPhone: norm.display || phoneRaw,
        group,
        custom1,
        valid: norm.valid,
        error: norm.reason
      });
    }
    return parsed;
  }

  // --- Minimal Pure-JS ZIP / OOXML .XLSX Reader ---
  async function inflateRaw(compressedBytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser does not support built-in DecompressionStream for .xlsx files. Please save as .csv and import.');
    }
    const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(stream).text();
  }

  async function unzipXmlMap(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    const len = bytes.length;

    // Locate End of Central Directory (0x06054b50)
    let eocdOffset = -1;
    const minOffset = Math.max(0, len - 65557);
    for (let i = len - 22; i >= minOffset; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) throw new Error('Invalid .xlsx file (ZIP directory not found).');

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);

    const decoder = new TextDecoder('utf-8');
    const entries = new Map();
    let ptr = cdOffset;

    for (let n = 0; n < totalEntries && ptr + 46 <= len; n++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const compression = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localHeaderOffset = view.getUint32(ptr + 42, true);
      const fileName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      ptr += 46 + nameLen + extraLen + commentLen;

      if (
        fileName === 'xl/sharedStrings.xml' ||
        fileName === 'xl/workbook.xml' ||
        fileName === 'xl/_rels/workbook.xml.rels' ||
        /^xl\/worksheets\/sheet\d+\.xml$/i.test(fileName)
      ) {
        if (localHeaderOffset + 30 <= len && view.getUint32(localHeaderOffset, true) === 0x04034b50) {
          const lfNameLen = view.getUint16(localHeaderOffset + 26, true);
          const lfExtraLen = view.getUint16(localHeaderOffset + 28, true);
          const dataStart = localHeaderOffset + 30 + lfNameLen + lfExtraLen;
          const slice = bytes.subarray(dataStart, dataStart + compSize);
          if (compression === 0) {
            entries.set(fileName, decoder.decode(slice));
          } else if (compression === 8) {
            entries.set(fileName, await inflateRaw(slice));
          }
        }
      }
    }
    return entries;
  }

  function colLettersToIndex(ref) {
    const letters = (ref || '').replace(/[^A-Za-z]/g, '').toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return Math.max(0, idx - 1);
  }

  function parseSharedStrings(xmlText) {
    if (!xmlText) return [];
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const siNodes = doc.getElementsByTagName('si');
    const list = [];
    for (let i = 0; i < siNodes.length; i++) {
      const tNodes = siNodes[i].getElementsByTagName('t');
      let text = '';
      for (let j = 0; j < tNodes.length; j++) {
        text += tNodes[j].textContent || '';
      }
      list.push(text);
    }
    return list;
  }

  function resolveFirstSheetPath(entries) {
    if (entries.has('xl/worksheets/sheet1.xml')) return 'xl/worksheets/sheet1.xml';
    for (const key of entries.keys()) {
      if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(key)) return key;
    }
    return null;
  }

  async function parseXlsxFile(file) {
    const buf = await file.arrayBuffer();
    const entries = await unzipXmlMap(buf);
    const sheetPath = resolveFirstSheetPath(entries);
    if (!sheetPath) throw new Error('No worksheet found inside .xlsx file.');

    const sharedStrings = parseSharedStrings(entries.get('xl/sharedStrings.xml'));
    const sheetDoc = new DOMParser().parseFromString(entries.get(sheetPath), 'application/xml');
    const rowNodes = sheetDoc.getElementsByTagName('row');
    const rows = [];

    for (let r = 0; r < rowNodes.length; r++) {
      const cNodes = rowNodes[r].getElementsByTagName('c');
      const rowArr = [];
      for (let c = 0; c < cNodes.length; c++) {
        const cell = cNodes[c];
        const ref = cell.getAttribute('r') || '';
        const colIdx = ref ? colLettersToIndex(ref) : c;
        const type = cell.getAttribute('t') || '';
        let val = '';

        if (type === 'inlineStr') {
          const tNodes = cell.getElementsByTagName('t');
          for (let k = 0; k < tNodes.length; k++) val += tNodes[k].textContent || '';
        } else {
          const vNode = cell.getElementsByTagName('v')[0];
          const rawV = vNode ? (vNode.textContent || '') : '';
          if (type === 's') {
            const sIdx = parseInt(rawV, 10);
            val = Number.isFinite(sIdx) && sharedStrings[sIdx] !== undefined ? sharedStrings[sIdx] : '';
          } else if (type === 'b') {
            val = rawV === '1' ? 'TRUE' : 'FALSE';
          } else if (type === 'str' || type === 'e') {
            val = rawV;
          } else {
            // Numeric cell (watch for Excel E+11 scientific format on phone numbers)
            if (rawV && /[eE][+-]?\d+$/.test(rawV)) {
              const num = Number(rawV);
              val = Number.isFinite(num) ? String(Math.round(num)) : rawV;
            } else {
              val = rawV;
            }
          }
        }
        rowArr[colIdx] = String(val).trim();
      }
      // Normalize sparse indices
      for (let k = 0; k < rowArr.length; k++) {
        if (rowArr[k] === undefined) rowArr[k] = '';
      }
      if (rowArr.some((x) => x !== '')) rows.push(rowArr);
    }
    return rows;
  }

  async function parseImportFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.xlsx')) {
      return await parseXlsxFile(file);
    }
    const text = await file.text();
    const delim = detectDelimiter(text);
    return parseDelimitedText(text, delim);
  }

  function guessColumnMapping(headers) {
    let phone = -1;
    let name = -1;
    let group = -1;
    let custom1 = -1;

    headers.forEach((h, idx) => {
      const s = String(h || '').toLowerCase();
      if (phone === -1 && /(phone|mobile|whatsapp|wa|contact|number|mob|tel|cell)/.test(s)) phone = idx;
      else if (name === -1 && /(name|student|parent|recipient|full|person)/.test(s)) name = idx;
      else if (group === -1 && /(class|grade|group|section|batch|dept)/.test(s)) group = idx;
      else if (custom1 === -1 && /(custom|roll|id|note|remark|fee|city)/.test(s)) custom1 = idx;
    });

    if (phone === -1) phone = headers.length > 1 ? 1 : 0;
    if (name === -1 && headers.length > 1) name = phone === 0 ? 1 : 0;
    return { phone, name, group, custom1 };
  }

  function csvEscape(val) {
    const s = String(val ?? '');
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function buildReportCsv(contacts) {
    const header = ['#', 'Name', 'Group', 'Custom1', 'Phone', 'Status', 'Mode', 'Timestamp', 'MessageId_Or_Error'];
    const lines = [header.map(csvEscape).join(',')];
    contacts.forEach((c, idx) => {
      lines.push([
        idx + 1,
        c.name || '',
        c.group || '',
        c.custom1 || '',
        c.displayPhone || c.phone || c.phoneRaw || '',
        c.status || 'pending',
        c.sentMode || '',
        c.updatedAt || '',
        c.metaId || c.error || ''
      ].map(csvEscape).join(','));
    });
    // Include UTF-8 BOM for Hindi & Punjabi Excel compatibility
    return '\uFEFF' + lines.join('\r\n');
  }

  global.CambridgeData = {
    normalizePhone,
    parseBulkTextLines,
    parseImportFile,
    guessColumnMapping,
    buildReportCsv
  };
})(window);

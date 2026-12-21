const { extractText, getDocumentProxy } = require('unpdf');
const mammoth = require('mammoth');

function httpError(status, message) {
  return Object.assign(new Error(message), { status, expose: true });
}

// Detect the real file type from its first bytes, not the browser-supplied mimetype.
function detectType(buffer) {
  if (buffer.length > 4 && buffer.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (buffer.length > 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return 'docx'; // ZIP container; mammoth rejects non-Word zips below
  }
  return null;
}

async function extractFromFile(buffer) {
  const type = detectType(buffer);
  if (!type) throw httpError(400, 'Upload a PDF or Word (.docx) file.');

  try {
    if (type === 'pdf') {
      const doc = await getDocumentProxy(new Uint8Array(buffer));
      const { text } = await extractText(doc, { mergePages: true });
      return { text: text.trim(), type };
    }
    const { value } = await mammoth.extractRawText({ buffer });
    return { text: value.trim(), type };
  } catch (err) {
    if (err && err.expose) throw err;
    throw httpError(422, 'That file could not be read. Check that it is a valid PDF or .docx.');
  }
}

module.exports = { extractFromFile, detectType, httpError };

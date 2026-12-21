// SQLite CURRENT_TIMESTAMP is UTC but has no "Z"; parse it explicitly as UTC.
function parseDbDate(value) {
  if (!value) return new Date(NaN);
  return new Date(String(value).replace(' ', 'T') + 'Z');
}
module.exports = { parseDbDate };

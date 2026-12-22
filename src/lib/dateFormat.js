/** Turns a stored "YYYY-MM-DD" date into "DD/MM/YYYY" for display. */
export const formatDisplayDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value || '';
};

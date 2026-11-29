export function greeting(fullName, now = new Date()) {
  const h = now.getHours();
  const part = h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
  return `Good ${part}, ${fullName.split(" ")[0]}`;
}

export function showHelp(text) {
  if (process.argv[2] !== "--help") return;
  console.log(text);
  process.exit(0);
}

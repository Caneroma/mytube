export function getSystemISTTheme() {
  const istHour = parseInt(
    new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour12: false }).split(':')[0],
    10
  );
  return (istHour >= 10 && istHour < 12) ? 'light' : 'dark';
}

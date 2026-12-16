const shapes = {
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>,
  voice: <><path d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/></>,
  replay: <path d="M4 5v5h5M4 10a8 8 0 1 1 1 7"/>,
  keys: <><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8"/></>,
  play: <path d="M6 4 20 12 6 20Z" fill="currentColor"/>,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="4"/>,
  full: <path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>,
  shrink: <path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/>,
  back: <path d="m14 6-6 6 6 6"/>,
  next: <path d="m10 6 6 6-6 6"/>,
  exit: <path d="M20 12H4m7-7-7 7 7 7"/>,
  save: <path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/>,
  chart: <path d="M5 19v-4m7 4V9m7 10V4" strokeWidth="3"/>,
  bulb: <><path d="M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8Zm1 4h4"/></>,
  enter: <path d="M20 5v10H4m5-5-5 5 5 5"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  check: <path d="m4 12 5 5L20 6"/>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/></>,
  repeat: <path d="m15 2 4 4-4 4m4-4H8a5 5 0 0 0-5 5v1m6 10-4-4 4-4m-4 4h11a5 5 0 0 0 5-5v-1"/>,
  list: <path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1" />,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  time: <><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
};
export function Icon({name, size=19, solid=false}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={solid ? 'currentColor':'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>;
}

export function Circuit() {
  return <svg className="cr-circuit" viewBox="0 0 320 170" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1.4">
      <path d="M326 38H210l-56 56H70M326 64H215l-52 52h-53l-40 40H20M326 88h-92l-32 32m124 5h-67l-22 22h-61M315 13H196l-35 35h-36"/>
      {[[70,94],[20,156],[202,120],[176,147],[125,48]].map(([x,y])=><circle key={y} cx={x} cy={y} r="4"/>)}
    </g>
  </svg>;
}

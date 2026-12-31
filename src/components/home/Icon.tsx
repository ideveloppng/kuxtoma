/** Line icons and simple drawings of goods. One stroke style for all of them. */
const PATHS: Record<string, string> = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  bag: 'M6 8h12l1 12H5L6 8zM9 8V6.500a3 3 0 016 0V8',
  pause: 'M9 6v12M15 6v12',
  play: 'M8 5.500v13l10-6.500z',
  plus: 'M12 5v14M5 12h14',
  menu: 'M4 8h16M4 16h16',
  close: 'M6 6l12 12M18 6L6 18',
  dress: 'M9 3l1 4-2 4 -3 10h14l-3-10-2-4 1-4M9 3c.8 1.600 5.200 1.600 6 0M8 11h8',
  mug: 'M5 8h11v7a4 4 0 01-4 4H9a4 4 0 01-4-4V8zM16 10h1.500a2.500 2.500 0 010 5H16M9 5V3.500M12.500 5V3.500',
  bowl: 'M3.500 11h17a8.500 8.500 0 01-5.500 8H9a8.500 8.500 0 01-5.500-8zM8 7.500c0-1.500 1.500-1.500 1.500-3M13 7.500c0-1.500 1.500-1.500 1.500-3',
  jar: 'M8 4h8v3H8zM7 7h10a2 2 0 011 2v10a2 2 0 01-2 2H8a2 2 0 01-2-2V9a2 2 0 011-2zM6 12h12M6 16h12',
  basket: 'M4 10h16l-2 10H6L4 10zM8 10l3-6M16 10l-3-6M9.500 13.500v3M14.500 13.500v3',
  scissors: 'M6 9a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM6 20a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM8 8l12 10M8 16L20 6',
  bread: 'M5 10a3.500 3.500 0 011-6.500h12A3.500 3.500 0 0119 10v10H5V10zM9.500 13v3M14.500 13v3',
  store: 'M4 10l1.500-6h13L20 10M4 10a2.700 2.700 0 005.300 0 2.700 2.700 0 005.400 0A2.700 2.700 0 0020 10M5.500 13v7h13v-7M10 20v-4h4v4',
  card: 'M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zM3 10h18M7 14.500h3',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  users: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM3 20c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M16 4.500a3.500 3.500 0 010 6.200M18 15c2 .700 3 2.500 3 5',
  chart: 'M5 20v-7M12 20V5M19 20V9',
  link: 'M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1',
  coin: 'M12 21a9 9 0 100-18 9 9 0 000 18zM9.500 16V8l5 8V8M8 11h8M8 13.500h8',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7.500V12l3 2',
};

export default function Icon({ name, size = 20, width = 1.8 }: { name: string; size?: number; width?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

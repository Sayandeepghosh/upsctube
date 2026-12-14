// Small monochrome syllabus vignettes for the empty catalogue.
const art = [
  <g key="polity">
    <path
      d="M11 91V47H32V41H39C39 16 77 16 77 41H84V47H105V91"
      fillOpacity=".13"
      fill="currentColor"
    />
    <path d="M58 23V6L71 10L58 14M39 41C39 15 77 15 77 41M49 40Q49 25 58 24Q66 25 67 40M33 46V41H83V46M7 47H109V53H7ZM9 81H107V86H9ZM4 87H112" />
    {Array.from({ length: 8 }, (_, i) => (
      <path key={i} d={"M" + (13 + i * 12) + " 54v26h5V54"} />
    ))}
    <path d="M32 59H84M32 76H84" opacity=".45" />
  </g>,
  <g key="history">
    <path
      fill="currentColor"
      fillOpacity=".13"
      d="M6 90V51H25V36H40V50H48V38H69V50H76V36H91V51H108V90"
    />
    <path d="M22 35H43L40 31Q40 24 33 20Q25 24 25 31ZM73 35H94L91 31Q91 24 84 20Q76 24 76 31ZM45 38H72L69 34Q69 26 58 22Q48 26 48 34ZM58 22V6L72 10L58 14M25 50V87M40 50V87M76 50V87M91 50V87M8 56H106M8 61H106M47 90V74Q47 67 58 64Q69 67 69 74V90" />
    {[32, 84].map((x) => (
      <path key={x} d={"M" + x + " 40v7m0 21v9"} />
    ))}
  </g>,
  <g key="geo">
    <circle cx="71" cy="28" r="15" fill="currentColor" fillOpacity=".12" />
    <path
      d="M6 80L43 24L66 59L82 39L115 81V95H4Z"
      fill="currentColor"
      fillOpacity=".12"
    />
    <path d="M27 48L39 43L45 51L51 44L61 52M43 25L41 36M71 54L79 52L84 59L92 52M8 70H21L27 64H46L50 71L71 77L47 82L44 90M83 76L91 58L101 76H84L92 68M91 76V90M7 31H29M12 26H21M73 70H78" />
  </g>,
  <g key="economy">
    <path
      d="M13 88V65H27V88M35 88V51H49V88M57 88V39H71V88M79 88V25H93V88"
      fill="currentColor"
      fillOpacity=".12"
    />
    <path d="M11 53L37 29L49 32L77 8M65 9L77 8V20" />
    <circle cx="80" cy="69" r="23" fill="var(--bg)" />
    <circle cx="80" cy="69" r="19" fill="currentColor" fillOpacity=".17" />
    <path
      d="M72 59H88M72 65H88M74 59C86 59 86 70 73 70L84 81"
      strokeWidth="2.8"
    />
  </g>,
  <g key="eco">
    <path d="M48 90Q43 64 58 53M49 76L26 54M57 54L80 31" />
    <path
      fill="currentColor"
      fillOpacity=".14"
      d="M57 56C35 18 82 25 92 7Q101 59 57 56ZM43 72Q10 78 9 36Q45 45 43 72ZM64 89Q62 58 103 59Q94 84 64 89Z"
    />
    <path d="M72 40V29M65 47L78 46M35 63L23 62M64 89L92 68M74 81L75 73M9 86Q28 76 48 87M22 27H33M27 21V32" />
  </g>,
  <g key="science" transform="rotate(14 60 51)">
    <circle cx="60" cy="51" r="6" fill="currentColor" />
    {[0, 60, 120].map((x) => (
      <ellipse
        key={x}
        cx="60"
        cy="51"
        rx="48"
        ry="17"
        transform={"rotate(" + x + " 60 51)"}
        fill="currentColor"
        fillOpacity=".04"
      />
    ))}
    <circle cx="19" cy="42" r="4" fill="currentColor" />
    <circle cx="82" cy="16" r="3" fill="currentColor" />
    <circle cx="74" cy="67" r="3" fill="currentColor" />
  </g>,
  <g key="news" transform="rotate(12 61 60)">
    <path
      d="M14 37H29V85Q29 93 21 93Q14 93 14 85Z M21 93H91Q98 93 98 86V15H29V37"
      fill="currentColor"
      fillOpacity=".12"
    />
    <path d="M38 25H88V36H38ZM38 45H59V67H38ZM67 46H88M67 53H88M67 60H88M67 67H88M38 75H88M38 82H79" />
  </g>,
  <g key="csat" transform="rotate(13 61 60)">
    <rect
      x="29"
      y="13"
      width="65"
      height="85"
      rx="7"
      fill="currentColor"
      fillOpacity=".12"
    />
    <rect x="37" y="22" width="49" height="18" rx="2" />
    <path d="M68 34H71M76 34H80M14 43H22M18 39V47M8 63H19" />
    {Array.from({ length: 9 }, (_, i) => (
      <rect
        key={i}
        x={38 + (i % 3) * 17}
        y={49 + Math.floor(i / 3) * 15}
        width="12"
        height="9"
        rx="2"
        fill="currentColor"
        fillOpacity=".16"
      />
    ))}
  </g>,
];
export function SubjectArt({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 110 90"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {art[index]}
    </svg>
  );
}

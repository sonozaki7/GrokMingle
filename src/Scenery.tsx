import { townArt } from './art'
import { memo } from 'react'
import { box } from './world'

// A single landscape shared by every stop. The far hills shift with the camera.
export const Hills = memo(function Hills() {
  return (
    <svg className="hills" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="daylight" x2="0" y2="1">
          <stop stopColor="#84d7fc" />
          <stop offset=".78" stopColor="#fffde0" />
        </linearGradient>
        <pattern id="peaks" width="250" height="200" patternUnits="userSpaceOnUse">
          <rect width="250" height="200" fill="url(#daylight)" />
          <path
            fill="#fffef6"
            d="M8 48h9V36h8v-7h17v5h9v9h16v5h8v6H8zM135 31h13v-9h7v-8h21v8h10v7h11v6h-62z"
          />
          <path
            fill="#80caca"
            d="M0 90h13V72h14V62h11V48h19v10h14v20h12v8h16V69h12V59h13V45h15V35h8v6h13v9h14v16h13v14h15v14h27V76h13v14h8v110H0z"
          />
          <path
            fill="#51b1a3"
            d="M0 126h12V96h14v-7h17v15h16V92h20V81h22v17h12v8h28V87h15V68h13V56h19v17h12v15h16v15h13v11h13v12h8v74H0z"
          />
          <path
            fill="#449775"
            d="M0 124h16v-9h5v-9h9v-9h15v9h12v6h13v8h15v-14h18V93h15v-6h10v-8h16v8h7v10h12v11h16v14h17v-11h17v-11h12v7h15v17h10v76H0z"
          />
        </pattern>
      </defs>
      <path fill="url(#peaks)" d="M0 0H1000V200H0z" />
    </svg>
  )
})

function Ground() {
  return (
    <svg
      className="ground"
      viewBox="0 0 1200 760"
      preserveAspectRatio="none"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <defs>
        <pattern id="paving" width="64" height="48" patternUnits="userSpaceOnUse">
          <rect width="64" height="48" fill="#ffe6ae" />
          <path fill="#ffdda1" d="M0 0h26v10h14v7H10v-6H0zM34 31h18v7H34zM9 26h6v2H9z" />
          <path fill="#fff0c3" d="M2 11h15v2H2zM30 29h21v2H30zM49 5h9v2h-9zM21 40h5v2h-5z" />
          <path fill="#f4c989" d="M0 10h13v1H0zM24 10h12v1H24zM44 37h10v1H44zM18 23h3v1h-3z" />
        </pattern>
        <pattern id="water" width="61" height="21" patternUnits="userSpaceOnUse">
          <rect width="61" height="21" fill="#43cfcb" />
          <path fill="#19b7bd" d="M1 9h11V7h15V5h5v4h-6v2H1zM43 15h13v3H43z" />
          <path fill="#8ce9d8" d="M14 15h10v-2h5v4H14zM39 4h14v2H39zM28 1h6v2h-6z" />
          <path fill="#fffce4" d="M6 2h7v1H6zM32 11h10v1H32zM45 10h4v1h-4z" />
        </pattern>
        <pattern id="bank" width="24" height="10" patternUnits="userSpaceOnUse">
          <rect width="24" height="10" fill="#905744" />
          <path fill="#d67d56" d="M0 0h23v4H0zM0 5h12v4H0zM13 5h11v4H13z" />
          <path fill="#ffb572" d="M0 0h23v1H0zM13 5h10v1H13zM1 5h8v1H1z" />
        </pattern>
        <pattern id="flowers" width="29" height="20" patternUnits="userSpaceOnUse">
          <rect width="29" height="20" fill="#72b746" />
          <path fill="#35794a" d="M1 9h4V6h5v4h3v3h6v4H2zM18 0h7v5h-7z" />
          <path fill="#c6de40" d="M1 5h5V3h3v4H1zM13 10h9v2h-9zM25 15h4v5h-4z" />
          <path fill="#ff6292" d="M8 6h3v2h2v3h-2v2H8v-2H6V8h2zM18 0h4v4h-4z" />
          <path fill="#fff4d1" d="M9 8h2v2H9zM20 11h2v2h2v2h-2v2h-2v-2h-2v-2h2zM2 16h2v2H2z" />
        </pattern>
        <pattern id="grass" width="76" height="44" patternUnits="userSpaceOnUse">
          <rect width="76" height="44" fill="#a3d956" />
          <path fill="#bce657" d="M0 0h15v6h9v8H4v-3H0zM42 20h10v-6h9v13H42zM9 36h11v6H9z" />
          <path fill="#82c14a" d="M9 24h3v5h4v-6h3v9H9zM62 5h6v4h-6zM45 35h2v6h-2zm4 2h5v2h-5z" />
          <path fill="#f7f59c" d="M2 7h4v4H2zM34 16h2v3h-2zM69 31h4v4h-4z" />
        </pattern>
        <path
          id="walkways"
          d="M36 208h255v59h35v21h83v-64h50v-40h282v39h52v65h100v-30h9v-70h258v162h-5v37h-34v13H924v-18h-64v74h-70v-75h-33v20h-48v19H489v-19h-53v-20h-26v75h-70v-74h-59v17H84v-11H36zM340 459h70v50h381v-50h69v173h311v87h-47v18H926v-15H275v16H80v-14H29v-88h311z"
        />
        <g id="lily">
          <path fill="#23856c" d="M0 0h17v3h3v5H0z" />
          <path fill="#bada41" d="M0 0h18v4H0zM31 4h8v4h-8z" />
          <path fill="#ff7399" d="M4 -4h3v-4h4v4h4v5H4z" />
          <path fill="#fff3bb" d="M7 -4h5v3H7z" />
        </g>
      </defs>
      <path fill="url(#grass)" d="M0 175h1200v585H0z" />
      <path
        fill="url(#flowers)"
        d="M0 177h1200v25H0zM0 387h46v24h58v14H0zM1112 425v-11h46v-23h42v34zM472 417h76v9h-76zM650 418h97v9h-97zM0 735h60v13h255v8h570v-8h252v-13h63v25H0z"
      />
      <use href="#walkways" stroke="#72ac40" strokeWidth="15" />
      <use href="#walkways" stroke="#e6ae64" strokeWidth="7" fill="url(#paving)" />
      <path fill="url(#bank)" d="M0 430h1200v20H0z" />
      <path fill="url(#water)" d="M0 444h1200v53H0z" />
      <path
        fill="#057578"
        opacity=".45"
        d="M0 444h1200v6H0zM0 450h106v4H0zM535 450h140v4H535zM1076 450h124v4h-124z"
      />
      <path fill="url(#bank)" d="M0 491h1200v8H0z" />
      <path fill="#ffe1a0" d="M0 489h1200v4H0zM0 428h1200v5H0z" />
      <path
        fill="url(#flowers)"
        d="M0 494h325v15H0zM420 494h357v12H420zM876 494h324v15H876zM430 549h339v20H430zM412 617h349v25H412z"
      />
      <use href="#lily" x="84" y="466" />
      <use href="#lily" x="242" y="479" />
      <use href="#lily" x="500" y="465" />
      <use href="#lily" x="685" y="480" />
      <use href="#lily" x="939" y="473" />
      <use href="#lily" x="1146" y="463" />
      {/* A tiny trail to a golden hilltop through the open arch. */}
      <path fill="#b8ebdc" d="M552 104h96v83h-96z" />
      <path fill="#67bd8e" d="M548 152h9v-8h12v-9h10v-5h23v8h20v-5h9v-9h18v57H548z" />
      <path fill="#df781e" d="M596 133h18v6h5v5h-30v-5h7zM601 119h7v16h-7z" />
      <path fill="#fff0a1" d="M593 139h22v3h-22zM598 133h13v4h-13zM603 110h3v21h-3z" />
      <path fill="#3c8f63" d="M547 148h26v8h11v5h36v-8h16v-7h17v42H547z" />
      <path
        fill="#ffe39f"
        d="M609 148h5v7h-9v4h-8v7h14v6h8v5h12v8h-63v-7h11v-8h13v-8h-4v-5h9v-5h12z"
      />
      <path fill="#ffd395" d="M540 185h120v50H540z" />
      <path fill="#ffa862" d="M552 184h96v5h-96zm-9 15h115v5H543zm-6 15h127v5H537z" />
    </svg>
  )
}

function Lanterns() {
  return (
    <svg className="lanterns" aria-hidden="true" viewBox="0 0 400 45" preserveAspectRatio="none">
      <defs>
        <g id="lamp">
          <path stroke="#74432d" d="M0 0v7" />
          <path fill="#ffb83c" d="M-1 18h2v5h-2z" />
          <path fill="#8b3327" d="M-3 5h6v14h-6z" />
          <path fill="#ef3923" d="M-4 7h8v2h2v6H4v2h-8v-2h-2V9h2z" />
          <path fill="#ffad26" d="M-3 8h6v8h-6z" />
          <path fill="#fff1a9" d="M-1 8h2v7h-2z" />
        </g>
      </defs>
      <path d="M0 0Q100 40 200 0Q300 40 400 0" fill="none" stroke="#673929" strokeWidth="1.5" />
      {Array.from({ length: 16 }, (_, i) => {
        const t = ((i % 8) + 0.5) / 8
        return <use key={i} href="#lamp" x={12.5 + 25 * i} y={80 * t * (1 - t)} />
      })}
    </svg>
  )
}

const props: [string, number, number, number, number][] = [
  // name, center x, base y, width, height; rear trees first
  ['tree', 12, 192, 204, 203],
  ['blossom', 308, 180, 200, 160],
  ['palms', 445, 150, 147, 151],
  ['tree', 790, 152, 243, 173],
  ['blossom', 1124, 196, 235, 224],
  ['palms', 943, 169, 168, 177],
  ['tree', 1193, 282, 137, 172],
  ['palms', 1102, 180, 120, 160],
  ['campus', 159, 226, 295, 210],
  ['gate', 600, 195, 332, 176],
  ['cafe', 378, 211, 192, 174],
  ['fruit', 822, 213, 186, 158],
  ['tree', 3, 293, 95, 123],
  ['palms', 26, 414, 121, 138],
  ['tree', 1171, 403, 122, 147],
  ['tree', 324, 431, 88, 80],
  ['blossom', 874, 432, 87, 83],
  ['tree', 42, 662, 180, 177],
  ['blossom', 282, 603, 130, 105],
  ['palms', 896, 620, 140, 139],
  ['blossom', 1137, 650, 220, 186],
  ['tree', 1193, 692, 124, 146],
  ['blossom', 8, 798, 167, 140],
  ['tree', 348, 821, 175, 134],
  ['tree', 1168, 814, 151, 151],
  ['blossom', 841, 823, 176, 140],
  ['palms', 483, 830, 178, 127],
  ['tree', 724, 825, 186, 116],
]

export const Scenery = memo(function Scenery() {
  return (
    <div className="scenery" aria-hidden="true">
      <Ground />
      {props.map(([name, x, base, w, h]) => (
        <img
          key={name + x}
          className={'prop prop-' + name}
          style={box(x, base - h / 2, w, h)}
          src={townArt(name)}
          alt=""
        />
      ))}
      <Lanterns />
      {[375, 825].map((x) => (
        <img
          className="bridge"
          key={x}
          src="/town/bridge.svg"
          style={box(x, 465, 154, 114)}
          alt=""
        />
      ))}
      <img
        className="prop classroom"
        src={townArt('room')}
        style={box(175, 572, 341, 188)}
        alt=""
      />
    </div>
  )
})

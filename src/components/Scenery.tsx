export default function Scenery({ variant = 0, className = '' }: { variant?: number; className?: string }) {
  const palettes = [['#182e30','#476265','#b2b8a0','#29474a','#102429'], ['#302a34','#746574','#d5bfa4','#594554','#211c2c'], ['#273332','#707d68','#d4c394','#485c4d','#172b28']];
  const p = palettes[variant % palettes.length];
  return <svg className={`scenery ${className}`} viewBox="0 0 700 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="700" height="440" fill={p[0]}/>
    <circle cx="488" cy="108" r="52" fill={p[2]} opacity=".72"/>
    <circle cx="490" cy="110" r="64" fill="none" stroke={p[2]} opacity=".15"/>
    <path d="M0 265 110 151 159 214 260 72 348 205 404 137 534 261 625 139 700 231V440H0Z" fill={p[1]}/>
    <path d="m260 72-31 108 31-20 35 27-17-72zM110 151l-30 53 28-12 23 15zM625 139l-22 55 26-16 21 19z" fill={p[2]} opacity=".46"/>
    <path d="M0 291 75 240 165 302 278 222 390 284 486 220 585 291 700 237V440H0Z" fill={p[3]}/>
    <path d="M0 341Q190 292 320 315T700 294V440H0Z" fill={p[0]} opacity=".8"/>
    <path d="M390 320q-90 28-18 46t-34 74h147q65-53-46-74t-19-46" fill={p[1]} opacity=".6"/>
    <path d="M408 180h50v134h-50zm-10 15 35-44 34 44zm18-42v-20h10v18zm28 0v-20h10v32z" fill={p[0]}/>
    <path d="M421 220v-17h9v17m9 0v-17h9v17m-21 55v-26q8-13 15 0v26" stroke={p[2]} strokeWidth="3" opacity=".45"/>
    <path d="M0 414q90-56 190-12t224 21 286-29v46H0Z" fill={p[4]}/>
    {[20,66,102,153,600,651,689].map((x,i)=><g key={x} transform={`translate(${x},${240+i%3*30})`} fill={p[4]}><path d="M0 0-30 78h14l-27 47h33v62H9v-62h34L16 78h14Z"/></g>)}
    <path d="m75 66 8-3 8 3m104-26 6-3 6 3m352 23 7-4 7 4" stroke={p[2]} fill="none" opacity=".4"/>
  </svg>;
}

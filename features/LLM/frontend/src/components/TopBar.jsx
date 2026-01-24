export default function TopBar() {
  // Logo SVG component for reuse
  const Logo = ({ className }) => (
    <svg viewBox="0 0 880 512" className={className} xmlns="http://www.w3.org/2000/svg">
      {/* Waveform tail */}
      <path d="M450 238 L470 238 L480 178 L490 298 L500 158 L510 318"
            stroke="#F4B5C8" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M500 158 L510 318 L520 163 L530 313 L540 173 L550 303 L560 183 L570 293 L580 193 L590 283 L600 203 L610 273 L620 213 L630 263 L640 223 L650 253 L660 228 L670 248 L680 232 L690 244 L700 235 L710 241 L720 237 L730 240 L740 238 L760 238 L790 238"
            stroke="#F4B5C8" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <path d="M760 238 L790 238 L820 238 L850 238"
            stroke="#F4B5C8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      {/* Rat */}
      <g transform="translate(512, 0) scale(-1, 1)">
        <path fill="#4A5E66" d="M362.835 254.108c-4.412-16.855 4.232-35.056 21.339-41.756c16.229-6.356 34.99.348 43.514 15.551c8.939 15.943 4.184 35.381-9.744 45.664c-3.234 2.388-7.469 2.956-11.255 1.603l-36.484-13.039a11.673 11.673 0 0 1-7.37-8.023z"/>
        <path fill="#657F8C" d="M472.538 303.833c-46.712-49.859-142.596-134.245-269.274-151.809l.025-.003l-4.797-1.698a2.242 2.242 0 0 1-1.317-3.073l1.099-2.455c.345-.769-.503-1.539-1.447-1.315l-31.155 4.764c-1.555.238-2.725-1.164-1.923-2.305l4.436-6.309c.54-.768-.289-1.701-1.32-1.48c-9.999 2.138-44.872 10.546-65.257 27.613c-25.078 17.341-41.512 46.295-41.512 79.093c0 53.074 43.025 96.099 96.099 96.099h300.239c19.303 0 29.3-23.037 16.104-37.122z"/>
        <path fill="#7C99A5" d="M369.804 278.887c-16.507-5.573-26.968-22.794-23.169-40.769c3.604-17.053 19.513-29.046 36.899-27.817c18.232 1.289 31.862 15.94 32.803 33.227c.218 4.014-1.633 7.865-4.843 10.285l-30.938 23.323a11.665 11.665 0 0 1-10.752 1.751z"/>
        <path fill="#F4B5C8" d="M381.294 276.671c-12.903-1.811-21.896-13.739-20.085-26.642c1.811-12.903 13.739-21.896 26.642-20.085s21.896 13.739 20.085 26.642l-26.642 20.085z"/>
        <path fill="#2B3B47" d="M430.564 287.132a7.633 7.633 0 0 0-8.004 7.242l-.659 13.182a7.633 7.633 0 0 0 15.246.762l.659-13.182a7.632 7.632 0 0 0-7.242-8.004z"/>
      </g>
    </svg>
  )

  return (
    <header className="h-16 bg-neutral-900 border-b border-neutral-800 flex items-center justify-between px-6">

      {/* Left: Text */}
      <div className="flex flex-col gap-1">
        <span className="font-bold text-white text-xl tracking-wider">REMI</span>
        <span className="text-[10px] text-neutral-500 tracking-widest uppercase">"anyone can cook"</span>
      </div>

      {/* Center - Tab selector will go here */}
      <div className="flex-1 flex justify-center">
        {/* Placeholder for PLAN / MIX tabs */}
      </div>

      {/* Right: Logo */}
      <div className="flex items-center">
        <Logo className="h-[60px] w-auto" />
      </div>
    </header>
  )
}

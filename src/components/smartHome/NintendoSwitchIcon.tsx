export default function NintendoSwitchIcon({size=24,className}:{size?:number;className?:string}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" focusable="false">
    <path d="M7 3H10V21H7A5 5 0 0 1 2 16V8A5 5 0 0 1 7 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
    <circle cx="6.1" cy="8.3" r="1.6" fill="currentColor"/>
    <path fillRule="evenodd" d="M14 2.2H17A5.8 5.8 0 0 1 22.8 8V16A5.8 5.8 0 0 1 17 21.8H14V2.2ZM18.1 12.4A1.9 1.9 0 1 0 18.1 16.2A1.9 1.9 0 0 0 18.1 12.4Z" fill="currentColor"/>
  </svg>;
}

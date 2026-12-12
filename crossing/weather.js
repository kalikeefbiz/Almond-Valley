import {seasonName,seasonTemp,YEAR} from '../src/data.js'
import {clamp,TAU} from './land.js'

// A reproducible climate for forecasts, saves and long runs. The first fronts
// are fixed. Later years drift as the basins to the west dry out.
const waves=[[3.47,.49],[12.18,.83],[25.32,.42],[36.1,1.43],[44.23,.53]]
const calendars=new Map()
export function fronts(year) {
  if(!calendars.has(year)){
    const roll=k=>Math.sin(year*(k+2.713)*17.8)
    calendars.set(year,waves.map(([start,duration],i)=>({
      from:year*YEAR+start+roll(i)*1.9,
      duration:duration*(1+.24*roll(i+9))
    })))
    if(calendars.size>6)calendars.delete(calendars.keys().next().value)
  }
  return calendars.get(year)
}
export function weather(day) {
  const doy=(day+15)%YEAR, hour=Math.round(day*96)%96/4,year=Math.floor(day/YEAR)
  const wind=fronts(year).find(s=>day>=s.from&&day<s.from+s.duration)
  const dust=wind?clamp(Math.sin(Math.PI*(day-wind.from)/wind.duration)*1.34):0
  const peak=seasonTemp(doy,year)+Math.cos(day*1.66)*1.34
  const temp=peak-4.5+Math.cos((hour-14)/24*TAU)*6.5+dust*3
  const heat=clamp((temp-32)/17)
  return {dust,temp,heat,season:seasonName(doy),hour,year:year+1,day:Math.floor(day)+1}
}

export function forecast(day){
  let low=99,high=-99
  for(let h=0;h<24;h++){
    const t=weather(day+h/24).temp
    low=Math.min(low,t);high=Math.max(high,t)
  }
  const wind=fronts(Math.floor(day/YEAR)).find(s=>s.from<day+1&&s.from+s.duration>day)
  return {low:Math.round(low),high:Math.round(high),season:weather(day).season,wind}
}

// One quiet warning on the weather instrument. No modal and no extra clock.
export function stormIn(S){
  const day=S.time/24
  const next=fronts(S.year-1).find(f=>f.from>day)
  return next?Math.ceil((next.from-day)*24):Infinity
}

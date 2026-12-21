// End-to-end new-game campaign using player orders and the original council.
import {play} from './crossing-run.mjs'
const {S}=play(110,false,false,{founding:true})
if(!S.won||S.lost||!Object.keys(S.streets).length)throw Error(S.lost||'Founding campaign did not reach independence')
console.log('Founding campaign reached independence on day',S.won,'with',S.people.length,'residents')

import '../episode'
import {createCast} from './bridge'
const setup=window.setup
window.setup=(plan,voices)=>setup(plan,voices,createCast)

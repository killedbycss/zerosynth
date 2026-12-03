type Voice = 'bell' | 'bass' | 'noise' | 'pad' | 'wood' | 'metal' | 'kick' | 'lead'
function track(voice: Voice, notes: string, pattern: string, cutoff: number, level: number, echo=0, chance=1, velocity=.7) {
  return {voice, notes:notes.split(' '), pattern, cutoff, level, echo, chance, velocity}
}
export const presets = [
  {world:'ice', tracks:[
    track('bell','D5 A5 E6 F5','x.....x..x....x.',6800,-15,.22),
    track('bass','D2 A2','x.......x.......',360,-16),
    track('noise','D6','...x.......x..x.',6100,-31,0,.7),
    track('pad','F3 A3 E4','x.......x.......',1450,-23,.18)]},
  {world:'forest', tracks:[
    track('wood','G4 D5 B4','x..x..x...x..x..',2100,-14,.08),
    track('lead','B4 A4 D5 G4','..x....x.x...x..',1700,-20,.13),
    track('noise','G5','.x.x...x..x..x.x',3000,-31,0,.6),
    track('bass','G2 D3','x.....x.x.......',490,-16)]},
  {world:'stone', tracks:[
    track('kick','C2','x.......x..x....',720,-13),
    track('metal','G4 Db5','....x.........x.',3700,-20,.32),
    track('wood','Eb3 G3','..x..x...x..x...',1200,-19,0,.63),
    track('pad','C2 G2','x.......x.......',650,-20)]},
  {world:'lava', tracks:[
    track('kick','F1','x...x...x...x...',1200,-12),
    track('noise','F4','..xx...x..xx...x',4500,-24,0,.82),
    track('lead','F3 Gb3 C4 Eb4','x.x.x.x.x.x.x.x.',2300,-18,.17),
    track('pad','F2 Gb2','x.......x.......',780,-21)]},
  {world:'sand', tracks:[
    track('noise','A5','.x.x.x.x.x.x.x.x',6800,-26),
    track('bass','A2 E2','x.....x...x.....',620,-16),
    track('lead','A4 B4 E5 D5','...x...x..x...x.',1900,-18,.22),
    track('pad','E4 A3','x.......x.......',1100,-26,.25)]}
]

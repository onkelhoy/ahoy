# Plan

## The game
- Hexagonal board (radius 10, 13 or 17). Six ports on the corners, home and goal are opposite: same distance for all.
- Sail to the goal, load, come home with a whole hull. First one home wins, the round is played out.
- A turn: roll both dice. **Light**: as in Fyr: line of 3, 1 behind + 2 in front, curve of 3 or triangle of 3 turned up from a lighthouse in any direction, dark turns the 6 round it down. **Steps**: 1-3 as on the die, +engine, -1 with two crew or fewer (never under 1).
- Tiles: open, wind (must go one step on), fog (stop), shallows (the player rolls: 1 back off, 2 stuck a round, 3 leak), and what you get by ending your turn there: bottle (order), chest (2 orders, coins), wreck (coins or cannonballs), castaway (crew), kraken, megalodon, pirates.
- Monsters and pirates have to be found on the map first. Only then can a card move a monster.
- The official rules of Fyr come first, what we add stays small. `rules/tests` has a test for each.
- Orders (dealt 5, keep 3, 1 a turn at any time in it, also before the dice): full steam, kraken, chum, sounding line, lantern, patch, pilot's wheel, second throw, white flag.
- Pirates roam. They board when beside you: pay, fight (cannonball), run, white flag. You can fire first within 2 hexes.
- Monsters stay until a card moves them, nobody can enter their hexagon. Beside one when the round ends: 1 in 3 the kraken takes crew, the megalodon a hole.
- Only yards mend: one hole a turn, you stay until whole, or pay coins. Any harbour sells crew, cannonballs, engine, plating, searchlight. Pirates can be waiting in a yard.
- Storms: a man can go overboard. Turn back or sail on.
- Hull 0: towed to the nearest yard, half the coins gone, a round lost. Nobody is out.

## Tasks
1. [x] scaffold
2. [x] rules + bots + tests
3. [x] stage
4. [x] models
5. [x] sound and music
6. [x] net
7. [x] atoms
8. [x] molecules
9. [x] pages
10. [x] game: director, camera, wildlife, weather
11. [ ] play it: solo and two browsers
12. [ ] pages build, workflow, README

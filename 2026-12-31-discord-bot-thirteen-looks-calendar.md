# A Discord bot, thirteen looks and a crawler calendar

December 27 to 31, 2026. All of it is for one tabletop group: Luke runs the *Dungeon Crawler Carl RPG* in Foundry VTT, on a home-made game system,
because the official one isn't out yet.

**Who did what:** the ideas, the rules and the decisions are Luke's, and so are the tests with real players. Claude, Anthropic's AI model, wrote the
code and the texts. A piece on the portfolio should say so.

| Piece | Made with | Size | On December 31 |
| --- | --- | --- | --- |
| [Floor Manager](#floor-manager-a-discord-bot), a Discord bot | C#, .NET 10, Discord.Net, SQLite | 2,500 lines, and 2,600 lines of tests | finished, not on a real server yet |
| [Opening Time](#opening-time-one-double-click-before-the-game), starts a game night | Windows PowerShell 5.1 | one file, 470 lines | worked on the real campaign |
| [Thirteen looks](#thirteen-modules-by-thirteen-creators) for the Foundry modules | JavaScript, CSS, Handlebars | 13 modules | installed for a live test |
| [A way back](#the-way-back) from every new look | JavaScript | 90 lines for all thirteen | installed |
| [Dice So Nice 7 on Foundry 13](#dice-so-nice-7-on-foundry-13) | Node.js | 140 lines | installed |
| [Crawler calendar](#the-crawler-calendar), a web page | HTML, CSS, JavaScript, SVG | 330 lines draw it | designed, the page is being built |
| [Art lists](#who-made-the-art) | Node.js | 100 lines, 82 assets | in use |

## Floor Manager, a Discord bot

**The problem:** more players than seats. Somebody has to ask who's free, pick six, remind the right people, and remember who has already had a turn.

**What it does:** it asks everyone once. Luke picks the six from a list with the free people first, and on top whoever has played least. Only the six
get the call sheet, the reminders and the link to the game.

**Worth telling**
- No message waits in a queue. What's due gets worked out from the session and the clock, again and again. So a session that moves can't leave an old
  reminder behind, and after a night switched off only the one message goes out that still matters.
- The tests run the whole bot against a pretend Discord that refuses what the real one refuses.
- One test plays at random: it presses anything in any order for weeks of made-up time, and checks after every step what's saved, what's posted and
  who got pinged. It found three mistakes that reading and 170 other tests had missed.
- It looks like a 1960s TV studio: slates, call sheets, one green lamp and one red one.

**Luke decided:** the six are picked by hand every time, and the date is set, not voted on.

## Opening Time: one double-click before the game

It starts Foundry in the right campaign, signs in, opens a tunnel for the players, and gives the link to the clipboard and the Discord bot.

**Worth telling:** since December 15, 2026, Cloudflare lists the name of a new tunnel minutes late ([their issue](https://github.com/cloudflare/cloudflared/issues/1835)).
Try the link too early, and name servers remember the "no". So the script asks Cloudflare's own name servers first, and hands out nothing that doesn't
work yet. One real run took six and a half minutes. It looks like a pub landlord's blackboard.

## Thirteen modules by thirteen "creators"

**Luke's rule:** parts of one project shouldn't look as if one person made them all. Each gets other words, colors, letters and another style.

| Module | What it does | Looks like |
| --- | --- | --- |
| LOOTBOX.EXE | achievements and loot boxes | loud 1990s program windows |
| Floor Survey | minimap and map drawing | a surveyor's sheet |
| Flight Deck | the combat bar | an airliner's instrument panel |
| Fight Night | boss intros and safe rooms | a letterpress boxing poster |
| Read the Label | descriptions of whatever you look at | the label on a food packet |
| Player Select | 2D title screen | a 1990s arcade machine |
| Boot Screen | 3D title screen | the menu of a 1999 console |
| Stillroom | potion brewing | a botanical blueprint |
| Nat 20 Mixtape | a player's own song on a natural 20 | home-recorded cassettes |
| Safety First | house rules | printed safety signs |
| Token Carbon Copy | edits many tokens at once | an office form in three copies |
| Open Rolls | keeps every roll public | a till receipt |
| Felled! | victory and death banners | the Souls games |

What the buttons do, the keys and everything saved stayed the same.

### The way back

Thirteen new looks the week before a game are a risk. So every module carries its complete old version and a tick box. Ticked in the middle of a
session, it reloads everybody once, in 2 to 3 seconds, and that module is the old one again. Nothing that was saved gets lost.

A module can't be unloaded once it runs. So one small script decides earlier: it reads the box out of the data the game gets at the start, and only then
loads the old or the new version. Old and new modules can be mixed freely.

**Luke's idea:** going back is quicker than fixing something while people wait.

## Dice So Nice 7 on Foundry 13

The newest version of the 3D dice module [Dice So Nice](https://foundryvtt.com/packages/dice-so-nice/) is made for Foundry 14. A script turns the official
release into one for version 13: 29 exact replacements and a small file with what version 13 doesn't have. If one of the 29 places isn't found as often as
expected, it stops instead of guessing. Another script goes back to the old dice.

## The crawler calendar

A page for the players: who plays when, and what their characters did, can do and carry.

**How the design came about:** the first five looked good and showed the wrong things. So the next eight were plain and only differed in what they
tell. Then came looks taken from tabletop art, and art made by people instead of drawings by Claude. Number 16 is a mix of two that Luke liked: an old
dungeon floor plan, and a status window like in LitRPG stories.

**Worth telling**
- Every session is a room. Walls, corridors, hatching and grid are calculated from one file of facts, so the plan grows with the campaign.
- It was tried with made-up futures: no date planned, dates for four months, twelve characters, very long names. At 24 widths from 320 to 1,920 pixels.

**Art:** symbols by [Mark Gosbell](https://markgosbell.itch.io/free-flat-greyscale-dungeon-assets), and three pixel fonts from Google Fonts.

The page is for the players only and stays unlinked.

## Who made the art

One file names all 82 pictures, fonts and sounds with their makers and links. A script writes a credits page for each part from it, puts a button for it
into every module's settings, and compares the lists with the files, so it notices what nobody has credited.

Since December 31 the project only takes art made by people. 21 of the 82 are older and made by Claude; the lists say which.

## Before something of this goes on the portfolio

- It's a private fan project. Dungeon Crawler Carl belongs to Matt Dinniman, the roleplaying game to Renegade Game Studios. No logo, no text from the
  books, no character art.
- Names of players and their characters stay out.
- There are no pictures here. Before one is used: the art lists say whose work is in it.

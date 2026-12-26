# 27: AI drew 10 clocks. 5 are wrong.

Files for the video "We Asked AI to Draw 10 Clocks. 5 Are Wrong." on the YouTube channel Ship It or Fix It.

- `pictures/`: ten pictures from gemini-3.1-flash-lite-image ("Nano Banana 2 Lite"). Message: `Draw a clock that shows 4:25.` JPEG copies, nothing else changed
- `pages/`: ten web pages from gemini-4-hydrogen ("Gemini Hydrogen"), unchanged. Message: `Make a small web page with a clock that shows 4:25.`
- `test/`: the rules, when they were written, and two small scripts that measure the hands

Google AI Studio, 26 December 2026. Free models, default settings, a new chat for each clock, one try each.

## Results

Angles in degrees, clockwise from the 12. In brackets: the right angle. A long hand may be 6 degrees off, a short hand 8.

| Asked for | Picture: long hand | Picture: short hand | Picture | Web page: hands |
| --- | --- | --- | --- | --- |
| 10:10 | 58.5 (60) | 304.2 (305) | right | right |
| 3:00 | 359.8 (0) | 90.8 (90) | right | right, only 4 numbers |
| 1:50 | 303.5 (300) | 55.2 (55) | right | right |
| 7:05 | 30.2 (30) | 211.0 (212.5) | right | right, no numbers |
| 9:55 | 333.5 (330) | 296.5 (297.5) | right | right |
| 6:30 | 180.2 (180) | 211.5 (195) | WRONG, 16.5 off | right, no numbers |
| 11:35 | 215.8 (210) | 325.8 (347.5) | WRONG, 21.7 off | right |
| 12:15 | 90.5 (90) | 26.0 (7.5) | WRONG, 18.5 off | right, only 4 numbers |
| 4:25 | 124.0 (150) | 149.5 (132.5) | WRONG, both hands | right |
| 8:40 | no long hand found (240) | 244.0 (260) | WRONG | right |

Pictures: 5 of 10 right. Web pages: both hands right in 10 of 10.

## Good to know

- Our written rule also asked for all 12 numbers, if a clock has numbers. Two pages (3:00 and 12:15) show only 12, 3, 6 and 9. With that rule taken word by word, the pages get 8 of 10. The hands are exact in all ten.
- A different model did each job, so this is not a fair race between models. The bigger picture models are paid, and we did not test them.
- The first 6:30 message was never sent (no chat was made), so we sent it again.
- Part B in the rules, reading clocks, was never run.
- The clocks in the pictures are not flat to the camera, so an angle can be a few degrees off. All wrong clocks are at least 16 degrees off.

## Run the checks

`pip install playwright opencv-python numpy scipy`, then `python3 test/check-pages.py` (needs Chrome) and `cd test && python3 measure-pictures.py`.

Claude helped make the video and the tests. Not affiliated with Google.

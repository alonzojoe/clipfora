# 0003 · Empty a reel and name it after its topic

Status: built · 2026-12-06

Long sources and renders fill the disk fast, and `new-reel-7` says nothing about what is inside. A **Clean up** button empties a reel to free its space, and a reel the app named takes its topic's name once it has clips.

## Requirements

| #   | Requirement                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | A **Clean up** button in the title bar, beside **New reel**, empties the open reel: sources, transcripts, assets, the AI's clips, scratch files, exports and references.                                     |
| R2  | It asks first, naming every folder and its size and the total it frees. Only `reel.json`, with the brief and the prompt, stays. The folders stay, empty.                                                     |
| R3  | It refuses while an export, transcription, download, copy or clipping run is going, and says which.                                                                                                          |
| R4  | **Clean up reel** after an export keeps working as before: it deletes the leftovers and keeps exports and post kits.                                                                                         |
| R5  | When a clipping run makes clips in a reel named `new-reel` or `new-reel-N`, the reel is renamed after its topic: the brief's first line, else the first source's name, in kebab case, at most 48 characters. |
| R6  | A reel the user named, or one already renamed, keeps its name. A taken name gets a number, and nothing is renamed while another job uses the reel's files.                                                   |
| R7  | Paths saved inside the reel, in `reel.json` and each `clips.json`, move with it, and the app keeps the renamed reel open.                                                                                    |
| R8  | A **Delete reel** button beside **Clean up** deletes the open reel's whole folder after a confirm, refuses while a job is running, and opens the newest reel left, or a new one.                             |

## Decisions

| Question                    | Decision                                                                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| When to rename              | When a run made clips, since by then the reel has a topic. Renaming on every brief keystroke would move folders mid-typing. |
| What the topic is           | The brief's first line is usually the campaign title. A reel with no brief falls back to its first source's file name.      |
| Delete the reel or empty it | Empty it: the brief and prompt are small and often reused for the next video.                                               |

## Risks

- A clipping run whose agent wrote outside its reel is not followed by the rename.
- Emptying deletes exports too. The dialog says so before anything goes.

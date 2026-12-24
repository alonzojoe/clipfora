# Content Rewards campaigns

Clips made in this folder are entered in paid clipping campaigns on Content Rewards (contentrewards.com, formerly run on Whop and still often called "Whop clipping"). A brand puts up a budget, clippers post clips from their own accounts and submit the link, and the brand pays per 1,000 views, but only for clips it approves.

Sources, read 2026-12-01: contentrewards.com/articles/why-clips-get-rejected, contentrewards.com/faqs and docs.whop.com/memberships-and-access/third-party-apps/content-rewards.

## The brief is the contract

The campaign info in the message is the brief. The brand approves or rejects every clip by hand, and may only reject for a rule written in that brief, or for fake views. Most rejections come from a detail the clipper skimmed past: the wrong hook, a missing tag or handle, the brand mention in the wrong place, the wrong length or a banned element.

So before cutting anything, turn the brief into a checklist of every requirement it states:

- platforms, and the length range per platform
- the hook or opening it asks for, and what the clip must say or show
- the brand name, handle, tags or link, and where each must appear (on screen, spoken, in the post caption)
- banned elements: words, topics, music, competitor names, other platforms' watermarks
- which footage is allowed, and whether outside music or images may be added
- the disclosure wording it wants
- captions, style or example clips it points to

Done when every sentence of the brief is either on the checklist or plainly not a requirement. When the message has no campaign info, use only the defaults below and say so in the report.

## Rules every clip follows

- **Disclosure at the start.** A missing disclosure is a valid reason to reject whatever the brief says, because the creator is responsible for the FTC endorsement rules. Use the brief's wording; without one, show `#ad` for the first 3 seconds with the `Disclosure` style below, and put `#ad` in the post caption.
- **A new edit for every campaign.** The same final clip in two campaigns, or one brand's logo swapped for another's, gets rejected. When earlier clips from the same source were made for a different campaign, cut fresh: a different moment, or at least a different start, hook and caption treatment. Never copy an earlier final file.
- **Only allowed footage.** Use the files in the message. Add outside music, images or clips only when the brief allows it. When a source carries another platform's watermark (a TikTok or Instagram logo from a downloaded video), crop it out of the 9:16 frame, or say in the report that it is still visible.
- **Clean and native.** No watermarks, no frames, no "follow for more" cards unless the brief asks.
- **Honest hooks.** The hook title must be paid off by the clip. Never promise something the clip does not show.

Add the disclosure style to the clip's `.ass` file, under the other styles:

```
Style: Disclosure,Arial,46,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,4,1,8,80,80,215,1
```

and a line for it, alongside the captions:

```
Dialogue: 1,0:00:00.00,0:00:03.00,Disclosure,,0,0,0,,#ad
```

It sits just below the top 200 px the platforms cover, above where the `Hook` style starts.

## Post kit

Next to each finished clip, write `<nn>-<clip>.post.txt` so the user can post and submit fast. Content Rewards only accepts a link submitted within 30 minutes of posting, from a linked account. Clipfora shows the kit beside the clip, lets the user tick it and adds a `Posted:` line: when you rewrite a kit, keep that line and the ticks the user made.

```
Platforms: TikTok, Instagram Reels
Length: 34 s (brief: 20 to 60 s)

Caption:
I posted less and my views doubled. Here is the schedule. #ad @brand #tag

Checklist:
- [x] disclosure on screen for 3 s and in the caption
- [x] @brand said in the first 5 s
- [ ] post from a linked Content Rewards account and submit the link within 30 minutes
```

The caption carries every tag, handle and link the brief asks for, plus the disclosure, in the brief's wording. The checklist lists each item from the brief's checklist with `[x]` when the clip meets it, and `[ ]` for what only the user can do or what the clip could not meet. Done when every brief requirement appears in it.

## What the agent never does

- Suggest buying views, likes, followers or engagement, or swapping accounts to boost them. Fake engagement gets clips rejected and accounts banned for good.
- Claim a clip will be approved or will earn a given amount.

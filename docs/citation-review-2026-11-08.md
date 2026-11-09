# Citation review, 8 November 2026

**Approved by Zack on 8 November 2026 and applied.** The 19 citations below and
the `calf` correction are now in `data/exercises.json`; those families carry
`mapping_status: "cited: primary regions traced to the sources listed"`. The
families under "nothing good enough" keep `"citations": []` and stay draft.

**One family was missing from this review: `antirot`.** The table covers 19
families and the uncited list covers 6, which is 25 of 26. The anti-rotation
family was never searched for. It stays draft and uncited, and it is the first
thing to pick up in the second pass.

Citations are stored as the PubMed Central id and title, with no url. The
records were confirmed through NCBI's eutils API rather than by fetching each
article page, and CLAUDE.md allows no url that was not fetched and confirmed.

## How these were found

Searched the PubMed Central open-access subset through NCBI's own eutils API,
sorted by relevance, one query per family. Every candidate below had its
abstract fetched and read, and the "what it actually supports" column says what
the abstract reports, not what the title implies. Where a paper does not cover
a region the mapping claims, the gap is stated rather than glossed.

A paper being in the OA subset means the full text is free to read, which
CLAUDE.md prefers.

## The proposed citations

| Family | Citation | What it actually supports | Confidence |
|---|---|---|---|
| `squat` | PMC6714362, Surface EMG analysis of three squat exercises | Quads directly: measured vastus lateralis, vastus medialis, biceps femoris, semitendinosus. **Does not measure glutes at all**, so the `glute_max` primary is uncovered by this source. 8 female athletes. | Partial |
| `lunge` | PMC6006536, Balance and lower limb muscle activation between in-line and traditional lunges | Measured vastus lateralis, biceps femoris, gluteus maximus and gluteus medius in 15 trained men. Covers both the quad and glute primaries and the `glute_med` secondary. | Good |
| `hinge` | PMC7046193, EMG activity in deadlift exercise and its variants, a systematic review | A PRISMA review of deadlift EMG across variants. The broadest single source here, and it covers the family rather than one rung. | Strong |
| `hipthrust` | PMC8006986, A comprehensive biomechanical analysis of the barbell hip thrust | Kinematics, kinetics and joint moments at hip, knee, ankle in 19 trained men, framed around the hip extensors. **This is biomechanics, not EMG**, and the paper says so. | Partial |
| `hpush` | PMC7579505, Effect of five bench inclinations on EMG of pectoralis major, anterior deltoid and triceps | Measures pectoralis major in three portions, anterior deltoid and triceps medial head at five bench angles, 30 trained adults. Covers `chest_mid` primary and all three secondaries. | Strong |
| `incline` | PMC7579505, same paper | The same study is the direct evidence for the incline mapping: it is literally about bench angle, so it supports splitting `chest_upper` and `front_delts` out as primary. | Strong |
| `dip` | PMC9603242, Bench, bar and ring dips, do kinematics and muscle activity differ | sEMG across three dip variations in 13 experienced males. | Good |
| `vpush` | PMC9354811, Front vs back and barbell vs machine overhead press, an EMG analysis | Measured anterior, medial and posterior deltoid, upper trapezius and pectoralis in 8 competitive bodybuilders. Covers `front_delts`, `side_delts` and `upper_traps`. **Does not cover the `triceps` or `serratus` secondaries.** | Good |
| `vpull` | PMC12452428, EMG analysis of back muscle activation during lat pulldown, effects of grip variations | Seven pulldown variants, 40 men with 5+ years training. Pulldown, not pull-up, so it covers the pattern rather than the bodyweight rungs. | Good |
| `hpull` | PMC12821611, HD-sEMG excitation of prime movers across scapular positions in the seated row | High-density EMG of upper, middle and lower trapezius, latissimus dorsi, lateral and posterior deltoid and biceps in 14 trained men. Covers the primaries and most secondaries in one source. | Strong |
| `latraise` | PMC7503819, An EMG analysis of lateral raise variations and frontal raise | Anterior, medial and posterior deltoid, pectoralis major, upper trapezius and triceps across four lateral raise variations in 10 competitive bodybuilders. Covers `side_delts` primary and `upper_traps` secondary. | Strong |
| `curl` | PMC13640259, Effects of grip variation on biceps brachii and brachioradialis EMG during the barbell curl | Biceps brachii and brachioradialis across three grips in 12 trained males. Covers `biceps`; brachioradialis is a forearm muscle, so it speaks to the `forearm_flexors` secondary more than to `brachialis`. | Good |
| `legcurl` | PMC4976165, Focusing on increasing velocity during heavy resistance knee flexion boosts hamstring activity | Machine knee flexion with quadriceps and hamstring EMG. **Participants are stroke patients**, a clinical population, which is a real limit on generalising to this tool's readers. | Weak |
| `calf` | PMC10753835, Triceps surae hypertrophy is greater after standing versus seated calf-raise training | Directly compares standing, knee extended against seated, knee flexed plantarflexion. This is the evidence for adding the seated calf raise and listing `soleus`: the knee angle is what changes which head is loaded. | Strong |
| `adductor` | PMC10541765, Comparison of EMG activity in the adductors during the Copenhagen adductor exercise and adductor slide | Adductor longus and adductor magnus EMG in 21 male ice hockey players. **Neither exercise is in our ladder**, so it supports the muscle, not the movement. | Partial |
| `hipabduct` | PMC2912252, EMG analysis of the three subdivisions of gluteus medius during weight-bearing exercises | All three subdivisions of gluteus medius across weight-bearing exercises, 15 pain-free subjects. | Good |
| `antiext` | PMC13215240, Effects of surface stability on muscle activation during the plank | Upper and lower rectus abdominis and anterior deltoid across four plank conditions in 16 males. Covers `rectus_abdominis` primary; **does not cover the `obliques` or `serratus` secondaries**. | Partial |
| `trunkflex` | PMC8915105, EMG comparison of an abdominal rise on a ball with a traditional crunch | Upper and lower rectus abdominis, internal and external oblique, transversus abdominis and erector spinae in 20 adults. Covers the primary and the `obliques` secondary. | Strong |
| `carry` | PMC11042841, The quantification of muscle activation during the loaded carry movement pattern | Rectus abdominis, external oblique, longissimus and multifidus across farmer's and suitcase carries and holds. Directly about both carries in our ladder. | Strong |

## Families with nothing good enough

Searched and found no open-access source that covers the mapping honestly.
These should stay `draft` with an empty `citations` array rather than take a
weak citation that implies more than it shows.

`backext`, `fly`, `shrug`, `reardelt`, `triext`, `legext`

The searches for these kept returning clinical, surgical or anatomy papers
rather than resistance-training EMG. `triext` and `legext` in particular are so
obviously single-joint that the literature is mostly about something else.
Worth a second pass with different search terms rather than a decision today.

## Mapping corrections to approve or reject

**1. `calf` lists `soleus` as both primary and secondary.** My error, introduced
when I added the seated calf raise. It changes no number, because both heads sit
in the `calves` group and primary already wins, but the data contradicts itself.
Proposed: drop `soleus` from `secondary_regions`, keep it primary. PMC10753835
supports it being primary once a bent-knee rung exists.

**2. Five regions are drawn on the figures but are never any family's primary.**
`forearm_extensors`, `lower_traps`, `serratus`, `teres_infraspinatus`,
`tibialis`. Two of those, `forearm_extensors` and `tibialis`, are named by no
family at all, primary or secondary, so they can never leave "Not trained"
however someone builds their week.

`lower_traps` and `teres_infraspinatus` belong to `upperback`, which is a major
group, so they are at least shaded by the rows and pulldowns that train that
group. `forearm_extensors`, `serratus` and `tibialis` belong to minor groups,
which never trigger gap warnings, so the practical cost is small.

Proposed: no new families today, but decide whether you want a wrist extension
and a tibialis family, or whether to stop drawing regions nothing trains.

**3. `vpush` claims `serratus` and `triceps` as secondaries** that its proposed
citation does not cover. Not necessarily wrong, just uncited. Same for
`antiext`'s `obliques` and `serratus`.

## What I would do next

Approve the 19 citations and the `calf` correction, which I would apply as a
data-only change with a test asserting every cited family's `mapping_status`
moves off `draft` and the six uncited ones stay on it. Then take a second pass
at the six empty families with different search terms before deciding whether to
leave them draft permanently.

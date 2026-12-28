# HelpMeRip.

**Live Demo:** [https://rahuldevpradhan99.github.io/helpmerip/](https://rahuldevpradhan99.github.io/helpmerip/)

**Zero ads. Zero bro-science. Interactive 3D muscle atlas, biomechanics encyclopedia, looping GIF demos, vetted free coach programs, searchable Google Sheets database, and a custom workout plan builder tuned to your exact gym equipment.**

---

## Features

### 1. Interactive 3D Body Map & Instant GIF Demos
- Sculpted procedural 3D human anatomical figure built with **Three.js** (`OrbitControls`, studio lighting, plinth pedestal, `Front / Back / Left / Right` camera presets).
- **18 individually clickable muscle groups** with real-time hover callouts, primary (arterial vermilion) vs. synergist (clinical slate blue) vs. stabilizer (warm ochre) color coding, plus a **2D SVG map toggle/fallback**.
- Equipment filters (`All`, `Barbell`, `Dumbbells`, `Cables`, `Bodyweight`, `Machines`) and a **`My Gym Only`** toggle.
- **65 locally generated looping `GIF89a` demonstrations** (`public/demos/*.gif`) built with anti-aliased SDF capsules, 2-bone analytical inverse kinematics, grounded silhouettes, and tempo progress bars — instant load, works offline, zero broken external links.

### 2. Encyclopedia-Style Exercise Directory
- Classic ExRx-inspired searchable directory with **Index** table and **Cards** views.
- Filter by muscle, equipment, mechanics (`Compound` / `Isolation`), force pattern (`Push`, `Pull`, `Hinge`, `Squat`, `Static`, `Rotation`), or **`My Gym Only`**.
- Full biomechanics specimen sheet modal with joint actions, tempo, ROM/lever notes, numbered setup & execution cues, breathing, common faults, and clickable **"Equipment Occupied? Instant Alternatives"** swaps showing which swaps are available in your active gym.
- Global **`⌘K` / `Ctrl+K`** quick-jump search across muscles, exercises, coach programs, and spreadsheets.

### 3. Vetted Free Coach Programs (Web + App)
- **7 structured strength & hypertrophy programs** from respected coaches and community standards:
  - **GZCLP** (Cody Lefever)
  - **28 Free Programs — Modular SBD** (Greg Nuckols / Stronger By Science)
  - **Science-Based PPL Framework** (Jeff Nippard)
  - **5/3/1 for Beginners** (Jim Wendler)
  - **PHUL** (Brandon Campbell)
  - **Basic Beginner Routine / Phrak's GSLP** (The Fitness Wiki)
  - **Candito 6-Week Strength** (Jonnie Candito)
- Live **3D Muscle Heatmap** per training day, built-in `localStorage` workout logging, official source links (e.g., `thefitness.wiki`, `strongerbyscience.com`, `boostcamp.app`, `liftvault.com`), and 1-click **CSV export for Google Sheets**.

### 4. Custom Workout Plan Builder
- Auto-generate balanced routines or build from a blank canvas around:
  - **Goal / Format**: Fat Loss, HIIT / Conditioning, Bulking / Hypertrophy, Max Strength, Body Recomp, General Fitness & Health
  - **Split Format**: Auto, Full Body, Upper/Lower, PPL, PPL + Upper/Lower, Arnold Split, HIIT Circuit, Bodypart Split, Blank Canvas
  - **Schedule & Individualization**: `2–6` days/week, `25–75+` min sessions, experience level, up to 3 priority muscles, and joint-friendly filters (`Lower Back Safe`, `Knee Friendly`, `Shoulder Friendly`)
- Full manual editing: add/rename/delete days, reorder/swap/remove exercises, edit sets/reps/rest/notes/load inline, live **`Day` / `Week` 3D balance heatmap**, weekly direct-set bars, built-in **HIIT & Rest Interval Timer** (Tabata, 30/30, 40/20, rest timers, Web Audio chime), plus **CSV export**, **Copy text**, and **Print / Save PDF**.

### 5. `My Gym` Specific Equipment Inventory
- Equipment varies gym to gym — save multiple named **Gym Profiles** (`Full Commercial Gym`, `Home Barbell Garage`, `Apartment / Hotel Gym`, `Home Dumbbells Only`, `No Equipment / Travel`, or create your own).
- Toggle **22 specific equipment pieces** (barbell, squat rack, flat/incline bench, dumbbells, cable tower, lat pulldown, seated row station, leg press, leg extension, leg curl, reverse pec deck, pull-up bar, dip bars, Roman chair, ab wheel, etc.) mapped accurately to all **65/65 exercises**.
- **Add custom equipment** unique to your gym or home (kettlebells, Smith machine, resistance bands, TRX, trap bar, weighted vest, etc.).
- Integrated across the 3D Body Map, Encyclopedia, Exercise Detail Modal, and Custom Plan Builder.

### 6. Searchable Free Google Sheets Database (32 Programs)
- Filter **32 routines** (Metallicadpa PPL, GZCLP, SBS 28 Free, 5/3/1 Beginner / BBB / Building the Monolith, PHUL, PHAT, nSuns 4/5/6-day, Candito, Texas Method, Madcow 5×5, Calgary Barbell, Sheiko, Smolov Jr., Lyle GBR, Fierce 5, Dumbbell-Only PPL, Bodyweight RR, Arnold Split, etc.) by **days/week**, **goal**, **experience level**, **split**, and **equipment**.
- Expandable split previews, column sorting, verified reference links, and 1-click **Google Sheets-compatible `.csv` download** (`File → Import → Upload`).

### 7. Zero-BS Foundations & Calculators
- Interactive **1RM / 90% Training Max / Visual Barbell Plate Loader** (`lb` / `kg`)
- **Mifflin-St Jeor TDEE & Macro Calculator** (`Cut` / `Maintain` / `Bulk`)
- Progressive overload 4-lever framework, RPE/RIR scale, weekly MEV/MAV/MRV volume landmarks, honest supplement evidence tiers, and common myths debunked.

### 8. AI Studio (Puter.js + BYOK + On-Device MediaPipe Pose)
- **Zero-Key Default via [Puter.js](https://js.puter.com/v2/)** (User-Pays browser model) **plus full BYOK (Bring Your Own Key)** support for **Google Gemini API** and any **OpenAI-compatible endpoint** (OpenAI, OpenRouter, Groq, Ollama), saved strictly in your browser `localStorage`.
- **Physique, Body Fat % & Cuisine Meal Analyzer**: Upload a photo (compressed client-side — never stored) + height/weight/age/sex + diet (`Veg`, `Eggitarian`, `Non-Veg`, `Vegan`, `Jain`) + cuisine preference + budget mode (**`Student ≤ ₹100 / meal`**, `Moderate`, or `Exclusive / No Constraint`). Outputs an approximate visual body-fat % range, honest spot-reduction science check, a live **3D Body Map** of priority muscle areas, matched **My Gym** exercises with GIF demos, 1-click **"Build Plan For These Areas"**, and a 4-meal cuisine plan with approximate `₹` cost, calories, protein, carbs, fats, and fiber.
- **Snap-a-Photo → `My Gym` Profile**: Upload 1–3 gym photos to auto-detect equipment from the 22-item catalog plus custom gear and save directly as a Gym Profile.
- **Fix My Plan (Structured Plan Mutator)**: Describe an injury, busy machine, or time cap → generates exact JSON Before/After plan swaps with 1-click Apply.
- **Hands-Free Voice Copilot**: Browser `SpeechRecognition` mic + optional spoken readout grounded in your active `My Gym` inventory.
- **On-Device Webcam Form Checker**: Lazy-loaded **MediaPipe Pose Landmarker** running 100% locally in WebAssembly (zero video uploaded, `$0` forever) tracking joint angles and counting reps for Squat, Push-Up, Curl, and Overhead Press.

---

## Tech Stack
- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS 4
- **3D Rendering**: Three.js (`OrbitControls`, procedural sculpted anatomy)
- **Icons**: Lucide React
- **GIF Generation**: Pure-Node SDF anti-aliased rasterizer + `gifenc` (zero native dependencies)
- **Persistence**: Client-side `localStorage` (zero backend, zero tracking, zero ads)

---

## Getting Started

```bash
# Install dependencies
npm install

# Run local dev server
npm run dev

# Regenerate all 65 looping exercise GIF demos
npm run generate:demos

# Type-check and build production bundle
npm run build
```

---

## Project Structure

```text
├── public/demos/               # 65 generated looping GIF89a exercise demonstrations
├── scripts/generate-demos.mjs  # Pure-Node SDF + IK animated GIF generator
└── src/
    ├── components/             # BodyMap3D/2D, Encyclopedia, Programs, Builder, Timer, Modals
    ├── data/                   # muscles.ts, exercises.ts, equipment.ts, programs.ts, sheets.ts, foundations.ts
    ├── hooks/                  # useGymEquipment.ts (persistent multi-gym inventory store)
    ├── three/                  # buildBodyModel.ts (sculpted 3D anatomical mannequin)
    └── utils/                  # planGenerator.ts, exportCsv.ts
```

---

## Attribution
Program templates summarize well-known free routines and link out to their original authors and official public resources (including Stronger By Science, The Fitness Wiki, Jim Wendler, Boostcamp, and Lift Vault). HelpMeRip is free, non-commercial, and contains zero ads or paywalls.

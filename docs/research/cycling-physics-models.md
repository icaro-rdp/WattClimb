# Peer-Reviewed Cycling Physics and Cadence Models for WattClimb

- **Issue:** [icaro-rdp/WattClimb#3](https://github.com/icaro-rdp/WattClimb/issues/3)
- **Scope:** Primary sport-science equations, empirical parameter tables, numerical/analytical solvers, VAM formulas, and gearing-to-cadence viability models for WattClimb's **Climb** speed, **Effort Window** segmentation, and **Rider Profile** matching.

---

## 1. Executive Summary for WattClimb Implementation

1. **Power-to-Speed Core:** Use the steady-state **Martin et al. (1998)** longitudinal cycling power balance ([DOI: 10.1123/jab.14.3.276](https://doi.org/10.1123/jab.14.3.276)), retaining gravitational resistance ($P_g$), rolling resistance ($P_{rr}$), aerodynamic drag ($P_a$, including wheel rotational drag factor $F_w = 0.0044\text{ m}^2$), wheel bearing friction ($P_{bear}$), and drivetrain efficiency ($\eta \approx 0.977$).
2. **Cubic Solver Choice:** For **Climb** speed $v$ given **Target Effort** power $P$ under zero-wind assumptions, either **Cardano's depressed cubic closed form** (if the tiny $0.0087 v^2$ bearing quadratic is omitted or folded into $\eta$) or **3–4 iterations of Newton-Raphson** (for the exact Martin et al. polynomial or nonzero headwind $v_w$) converges to $< 10^{-5}\text{ m/s}$ error. Newton-Raphson is recommended in production because it handles wind and bearing terms uniformly without branch logic.
3. **Surface $C_{rr}$ & Impedance:** Map **Climb** surface tags to real-world empirical $C_{rr}$ bands that include **surface impedance** (vibrational/displacement losses on rough surfaces), not smooth steel-drum lab numbers alone ([SILCA Part 4B](https://silca.cc/blogs/silca/part-4b-rolling-resistance-and-impedance); [John Karrasch](https://johnkarrasch.com/articles); [Bertucci et al., 2013](https://doi.org/10.1080/02640414.2013.792945)).
4. **Aerodynamic Drag ($C_d A$) & Air Density ($\rho$):** Scale a position-specific baseline $C_d A$ from **Rider Profile** height and weight using Du Bois / Bassett-style or Heil (2001) anthropometric scaling, shifting posture toward upright/tops on steep climbs, and adjust $\rho$ for **Climb** elevation (ISA barometric lapse) and ambient temperature.
5. **Cadence Viability for Effort Windows:** Convert predicted ground speed $v$ on each segment of a **Climb** into required RPM using the **Rider Profile**'s lowest gear ratio ($T_{\text{chainring}} / T_{\text{cog}}$) and ETRTO wheel circumference $L$. Any pitch where $\text{RPM} < \text{RPM}_{\min}$ violates the **Effort Window** cadence constraint (physiological climbing norms sit around $70\text{–}80\text{ RPM}$, dropping steeply below $\sim 60\text{ RPM}$ as torque stress dominates; [Lucía et al., 2001](https://pubmed.ncbi.nlm.nih.gov/11474339/) / [Sassi et al., 2009](https://pubmed.ncbi.nlm.nih.gov/19041974/)).

---

## 2. Longitudinal Cycling Power Model — Martin et al. (1998)

**Primary Source:** Martin, J. C., Milliken, D. L., Cobb, J. E., McFadden, K. L., & Coggan, A. R. (1998). *Validation of a Mathematical Model for Road Cycling Power*. Journal of Applied Biomechanics, 14(3), 276–291. ([DOI: 10.1123/jab.14.3.276](https://doi.org/10.1123/jab.14.3.276))

Martin et al. validated an engineering force-balance model against field SRM crank power measurements ($r = 0.97$, standard error $\approx 2.7\text{ W}$). Total crank power $P_{\text{tot}}$ (in Watts) equals the sum of external resistive powers divided by drivetrain efficiency $\eta$ ($E_{ch}$ in the original notation):

$$P_{\text{tot}} = \frac{P_a + P_{rr} + P_g + P_{ke} + P_{bear}}{\eta}$$

Expanding each term with ground speed $v$ ($\text{m/s}$), airspeed relative to the rider $v_a = v + v_w$ ($\text{m/s}$, where $v_w > 0$ is headwind), total system mass $m = m_{\text{rider}} + m_{\text{bike+gear}}$ ($\text{kg}$), standard gravity $g = 9.80665\text{ m/s}^2$, road grade fraction $GR = \Delta z / \Delta x_{\text{horiz}}$, slope angle $\theta = \arctan(GR)$, and acceleration $a = dv/dt$:

$$P_{\text{tot}} = \frac{v \left[ \frac{1}{2}\rho (C_d A + F_w) v_a^2 + m g C_{rr} \cos(\theta) + m g \sin(\theta) + m a + (91 + 8.7 v) \times 10^{-3} \right]}{\eta}$$

### Component Breakdown & Constants

| Term | Symbol | Exact Equation | Notes & Primary Constants |
| :--- | :---: | :--- | :--- |
| **Gravitational Resistance** | $P_g$ | $v \cdot m g \sin(\arctan(GR))$ | Dominates climbing power ($\sim 85\text{–}93\%$ on $\ge 6\%$ grades). Never substitute $GR$ for $\sin(\theta)$ above $\sim 10\%$ grade without checking error ($\sin\theta = GR / \sqrt{1 + GR^2}$). |
| **Rolling Resistance** | $P_{rr}$ | $v \cdot m g C_{rr} \cos(\arctan(GR))$ | Normal force scales with $\cos\theta = 1 / \sqrt{1 + GR^2}$. Martin et al. used $C_{rr} = 0.0032$ for smooth road clinchers (from Kyle, 1988). |
| **Aerodynamic Drag** | $P_a$ | $\frac{1}{2} \rho (C_d A + F_w) v_a^2 \cdot v$ | $F_w = 0.0044\text{ m}^2$ accounts for rotational spoke/wheel drag area ([Martin et al., 1998](https://doi.org/10.1123/jab.14.3.276)). If $v_w = 0$, $P_a \propto v^3$. |
| **Wheel Bearing Friction** | $P_{bear}$ | $v \cdot (91 + 8.7 v) \times 10^{-3}$ | Empirical hub bearing loss in Watts (from Dahn et al., 1991, cited in Martin et al., 1998). Typically $< 1\text{ W}$ at climbing speeds ($0.3\text{–}0.7\text{ W}$). |
| **Kinetic Acceleration** | $P_{ke}$ | $m v a$ | $0$ for steady-state **Target Effort** pacing ($a = 0$). |
| **Drivetrain Efficiency** | $\eta$ | Denominator scaling factor | **Martin et al. (1998):** $\eta = 0.976\text{–}0.977$ ($97.7\%$, $\sim 2.3\%$ loss) validated via SRM vs. calibrated ergometer. Modern lab tests (Friction Facts / CeramicSpeed; [SILCA](https://silca.cc/blogs/silca)) confirm **$0.97\text{–}0.98$** for clean 2x road drivetrains at $250\text{–}350\text{ W}$, dropping to **$0.95\text{–}0.96$** under extreme 1x cross-chaining, dirty chains, or small cog radii. |

---

## 3. Empirical Rolling Resistance ($C_{rr}$) by Road Surface

### Smooth-Drum Hysteresis vs. Real-World Surface Impedance
Laboratory steel-drum tests (e.g., [Bicycle Rolling Resistance (BRR)](https://www.bicyclerollingresistance.com/), standardized at $29\text{ km/h}$ and $42.5\text{ kg}$ load) isolate pure rubber/casing hysteresis. For example, elite road tires (Continental GP 5000 S TR, 25–28 mm) test around **$C_{rr} \approx 0.0026\text{–}0.0033$** ($\sim 8.8\text{–}11.5\text{ W}$ per tire on a smooth drum), while fast gravel tires (Continental Terra Speed TR 35 mm) test slightly higher ($\sim 12.5+\text{ W}$ per tire on drum).

However, outdoor rough roads introduce **impedance** (energy lost to vertical vibration of bike and rider) and **surface displacement** (pushing loose stones aside). Above a surface-dependent **break-point pressure**, increasing tire pressure raises total $C_{rr}$ ([SILCA Part 4B: Rolling Resistance and Impedance](https://silca.cc/blogs/silca/part-4b-rolling-resistance-and-impedance)). Real-world field testing via the **Chung Virtual Elevation Method** ([John Karrasch](https://johnkarrasch.com/articles)) and coast-down field experiments ([Bertucci et al., 2013](https://doi.org/10.1080/02640414.2013.792945); [Tengattini & Bigazzi, 2018](https://doi.org/10.1080/02640414.2018.1458587); [Whitt & Wilson, *Bicycling Science*](https://mitpress.mit.edu/9780262538404/bicycling-science/)) establish the following operational $C_{rr}$ parameter table for WattClimb:

### Recommended $C_{rr}$ Parameter Table by Surface

| WattClimb Surface Class | Typical $C_{rr}$ Range | Recommended Default $C_{rr}$ | Primary Empirical Basis & Physical Regime |
| :--- | :---: | :---: | :--- |
| **Smooth Tarmac / New Asphalt** | $0.0030\text{–}0.0045$ | **$0.0040$** | Martin et al. (1998) used $0.0032$ (Kyle, 1988); *Bicycling Science* lists $0.004\text{–}0.005$; BRR fast road tires ($0.0026\text{–}0.0033$) plus mild real-world road texture. |
| **Worn Asphalt / Rough Tarmac** | $0.0045\text{–}0.0070$ | **$0.0055$** | Micro-impedance onset ([SILCA](https://silca.cc/blogs/silca/part-4b-rolling-resistance-and-impedance)); *Bicycling Science* rough pavement ($0.006\text{–}0.010$ for older narrow tires); [Bertucci et al. (2013)](https://doi.org/10.1080/02640414.2013.792945) MTB tires on asphalt ($\sim 0.007$). |
| **Chipseal (Coarse Tar & Aggregate)** | $0.0050\text{–}0.0085$ | **$0.0065$** | Macro-texture impedance penalty ([SILCA Surface Guide](https://silca.cc/blogs/silca/part-4b-rolling-resistance-and-impedance); UCPRC pavement preservation studies). Sensitive to tire width and pressure. |
| **Packed Gravel (Cat 1 Hardpack)** | $0.0045\text{–}0.0090$ | **$0.0070$** | Chung-method field tests ([John Karrasch](https://johnkarrasch.com/articles)) show fast wide tubeless tires ($40\text{–}45\text{ mm}$) achieve $0.0045\text{–}0.0070$ on firm hardpack; narrower/stiffer setups trend toward $0.008\text{–}0.010$. |
| **Moderate / Mixed Gravel (Cat 2)** | $0.0075\text{–}0.0120$ | **$0.0100$** | Combined impedance + minor stone displacement ([John Karrasch](https://johnkarrasch.com/articles); [SILCA](https://silca.cc/blogs/silca/part-4b-rolling-resistance-and-impedance)). |
| **Loose Gravel (Cat 3 / Unconsolidated)** | $0.0120\text{–}0.0250$ | **$0.0150$** | Dominated by gravel displacement and sinkage; [Bertucci et al. (2013)](https://doi.org/10.1080/02640414.2013.792945) found $\sim 0.020$ on hard sand; rolled/loose gravel reaches $0.020\text{–}0.040$ if deep or unconsolidated. |
| **Cobbles (Pavé / Setts)** | $0.0100\text{–}0.0300$ | **$0.0150$** | Extreme macro-impedance ([SILCA](https://silca.cc/blogs/silca/part-4b-rolling-resistance-and-impedance)); *Bicycling Science* notes $0.015\text{–}0.030+$ depending on block spacing, tire volume, and suspension/rider absorption. |

> **Design Note for WattClimb:** On steep climbs ($\ge 8\%$), $C_{rr}$ contributes relatively modest power compared to gravity, yet at $v = 2.5\text{ m/s}$ and $m = 78.5\text{ kg}$ ($\cos\theta \approx 0.99$), an increase of $\Delta C_{rr} = 0.010$ adds $\Delta P_{rr} \approx 19\text{ W}$—enough to meaningfully slow climbing speed and push cadence below a rider's minimum threshold on steep loose gravel.

---

## 4. Aerodynamic Drag ($C_d A$) & Air Density ($\rho$)

### 4.1 Anthropometric Estimation of $C_d A$

**Primary Literature:**
- **Heil, D. P. (2001).** *Body mass scaling of projected frontal area in competitive cyclists*. European Journal of Applied Physiology, 85(3–4), 358–366. ([DOI: 10.1007/s004210100424](https://doi.org/10.1007/s004210100424), [PMID: 11560092](https://pubmed.ncbi.nlm.nih.gov/11560092/))
- **Grappe, F., Candau, R., Belli, A., & Rouillon, J. D. (1997).** *Aerodynamic drag in field cycling with special reference to the Obree's position*. Ergonomics, 40(12), 1299–1311. ([DOI: 10.1080/014101397187449](https://doi.org/10.1080/014101397187449), [PMID: 9407335](https://pubmed.ncbi.nlm.nih.gov/9407335/))
- **Bassett, D. R. Jr., et al. (1999).** *Comparing cycling world hour records, 1967–1996: modeling with empirical data*. Medicine & Science in Sports & Exercise, 31(11), 1665–1676. ([DOI: 10.1097/00005768-199911000-00025](https://doi.org/10.1097/00005768-199911000-00025), [PMID: 10589872](https://pubmed.ncbi.nlm.nih.gov/10589872/))
- **Debraux, P., Grappe, F., Manolova, A. V., & Bertucci, W. (2011).** *Aerodynamic drag in cycling: methods of assessment*. Sports Biomechanics, 10(3), 197–218. ([DOI: 10.1080/14763141.2011.592209](https://doi.org/10.1080/14763141.2011.592209))

#### Option A: Du Bois Body-Surface Scaling from Reference Rider (Recommended for WattClimb)
When only rider mass $m_b$ ($\text{kg}$) and height $h_b$ ($\text{cm}$) are stored in the **Rider Profile** (no trunk angle / seat-tube angle measurements), scale a reference rider ($m_{\text{ref}} = 75\text{ kg}$, $h_{\text{ref}} = 175\text{ cm}$, baseline hoods $C_d A_{\text{ref}} = 0.300\text{ m}^2$) using Du Bois body-surface-area exponents:

$$C_d A_{\text{hoods}}(m_b, h_b) = 0.300 \cdot \left(\frac{m_b}{75}\right)^{0.425} \cdot \left(\frac{h_b}{175}\right)^{0.725}$$

*(If height $h_b$ is omitted from the **Rider Profile**, Heil (2001) and Swain (1987, 1994) establish that overall $C_d A$ scales allometrically with body mass alone as $m_b^{0.312\text{–}0.33}$, because body frontal area $A_p \propto m_b^{0.762}$ while drag coefficient $C_d \propto m_b^{-0.45}$, and the bicycle adds a constant frontal area of $\approx 0.117\text{–}0.124\text{ m}^2$.)*

#### Option B: Heil (2001) Body-Frontal-Area Regression (When Frame Geometry Known)
$$\text{Body } A_p = 0.00433 \cdot \text{STA}^{0.172} \cdot \text{TA}^{0.0965} \cdot m_b^{0.762}$$
where $\text{STA}$ is seat-tube angle (degrees) and $\text{TA}$ is trunk angle (degrees).

#### Position Multipliers & Typical $C_d A$ Ranges

| Riding Position | Multiplier vs. Hoods | Reference Rider ($75\text{ kg}, 175\text{ cm}$) | Typical Literature Range ($\text{m}^2$) | WattClimb Climbing Context |
| :--- | :---: | :---: | :---: | :--- |
| **Tops / Upright Climbing** | $1.15\text{–}1.30$ | $0.345\text{–}0.390\text{ m}^2$ | $0.34\text{–}0.45$ (up to $0.50$ gravel/MTB) | Default climbing posture on grades $\ge 5\%$ (hands on tops or relaxed hoods, open chest for ventilation). |
| **Hoods (Standard Road)** | $1.00$ | $0.300\text{ m}^2$ | $0.30\text{–}0.35$ | Shallow climbs ($2\text{–}5\%$) and tempo riding. |
| **Drops (Aggressive Road)** | $0.90$ | $0.270\text{ m}^2$ | $0.26\text{–}0.30$ | Fast false-flats / headwind sections. |
| **Aero Bars (TT)** | $0.75$ | $0.225\text{ m}^2$ | $0.19\text{–}0.25$ | Not typical for steep **Climb** discovery. |

> **Note:** On steep climbs ($\ge 7\%$), $P_a$ is typically $< 6\%$ of total power, so a $\pm 0.03\text{ m}^2$ uncertainty in $C_d A$ alters predicted climbing speed by $< 0.05\text{ m/s}$ ($< 1\%$). Accurate $C_d A$ matters most on shallow climbs ($2\text{–}4\%$) where speeds exceed $20\text{–}25\text{ km/h}$.

---

### 4.2 Air Density ($\rho$) Adjustment for Altitude & Temperature

Using the **International Standard Atmosphere (ISA)** barometric model up to the tropopause ($h < 11{,}000\text{ m}$) combined with the ideal gas law for dry air:

- Sea-level standard constants: $\rho_0 = 1.225\text{ kg/m}^3$, $P_0 = 101{,}325\text{ Pa}$, $T_0 = 288.15\text{ K}$ ($15^\circ\text{C}$), lapse rate $L = 0.0065\text{ K/m}$, hydrostatic exponent $\frac{g M}{R L} = 5.25588$, specific gas constant for dry air $R_d = 287.058\text{ J/(kg}\cdot\text{K)}$.

1. **Atmospheric Pressure at Elevation $h$ (meters):**
   $$P(h) = 101325 \cdot \left(1 - \frac{0.0065 \cdot h}{288.15}\right)^{5.25588}$$

2. **Temperature ($T$ in Kelvin):**
   - If ambient temperature $T_c$ ($^\circ\text{C}$) is known (e.g., weather API): $T = T_c + 273.15$.
   - Otherwise, use ISA lapse temperature: $T(h) = 288.15 - 0.0065 \cdot h$.

3. **Dry-Air Density:**
   $$\rho(h, T) = \frac{P(h)}{287.058 \cdot T}$$

*(If relative humidity $RH \in [0, 1]$ is available, the CIPM / psychrometric correction splits dry air and water vapor via saturation vapor pressure $P_v = RH \cdot 611.21 \cdot \exp\!\left(\frac{(18.678 - T_c / 234.5) T_c}{257.14 + T_c}\right)$ and $\rho = \frac{P - P_v}{287.058 T} + \frac{P_v}{461.495 T}$. Humidity effects are $< 1\%$ in typical mountain conditions.)*

| Elevation $h$ (m) | ISA Pressure $P$ (Pa) | ISA Temp ($^\circ\text{C}$) | ISA $\rho$ ($\text{kg/m}^3$) | $\rho$ at $20^\circ\text{C}$ ($\text{kg/m}^3$) |
| :---: | :---: | :---: | :---: | :---: |
| $0$ | $101{,}325$ | $15.00$ | $1.2250$ | $1.2041$ |
| $1{,}000$ | $89{,}875$ | $8.50$ | $1.1116$ | $1.0680$ |
| $1{,}500$ | $84{,}556$ | $5.25$ | $1.0580$ | $1.0048$ |
| $2{,}000$ | $79{,}495$ | $2.00$ | $1.0065$ | $0.9447$ |
| $2{,}500$ | $74{,}683$ | $-1.25$ | $0.9568$ | $0.8875$ |

---

## 5. Solving for Climbing Speed ($v$) & VAM

### 5.1 Cubic Power-to-Speed Equation

Under steady state ($a = 0$, $v_w = 0$), rearranging Martin et al. (1998) yields a cubic polynomial in ground speed $v$:

$$A v^3 + B v^2 + C v + D = 0$$

where:
- $A = \frac{1}{2} \rho (C_d A + F_w) > 0$
- $B = 0.0087$ (from the speed-dependent wheel bearing term; $B = 0$ if omitted)
- $C = m g \left(C_{rr} \cos\theta + \sin\theta\right) + 0.091$
- $D = -\eta P_{\text{tot}} < 0$

#### Method A: Cardano's Analytical Closed Form (Depressed Cubic, $B = 0$)
When $B = 0$ (and $v_w = 0$), dividing by $A$ yields the depressed cubic $v^3 + p v + q = 0$:

$$p = \frac{C}{A}, \qquad q = \frac{D}{A} = -\frac{\eta P_{\text{tot}}}{A}$$

Because $A > 0$ and on uphill climbs $C > 0$, the discriminant $\Delta = \frac{q^2}{4} + \frac{p^3}{27}$ is strictly positive, guaranteeing a **single unique real positive root**:

$$v = \sqrt[3]{-\frac{q}{2} + \sqrt{\frac{q^2}{4} + \frac{p^3}{27}}} + \sqrt[3]{-\frac{q}{2} - \sqrt{\frac{q^2}{4} + \frac{p^3}{27}}}$$

*(Caution for implementation: in standard floating-point math libraries, `pow(negative, 1/3)` returns `NaN`; use `math.cbrt` or `copysign(abs(x)**(1/3), x)` on the second radical.)*

#### Method B: Newton-Raphson Numerical Solver (Recommended)
Newton-Raphson solves the full Martin et al. cubic (including $B = 0.0087$ and any headwind $v_w$ where $P_a = \frac{1}{2}\rho(C_d A + F_w)(v + v_w)^2 v$) directly:

$$f(v) = \frac{1}{2}\rho(C_d A + F_w)(v + v_w)^2 v + 0.0087 v^2 + C v - \eta P_{\text{tot}}$$
$$f'(v) = \frac{1}{2}\rho(C_d A + F_w)\left(3v^2 + 4 v v_w + v_w^2\right) + 0.0174 v + C$$
$$v_{n+1} = v_n - \frac{f(v_n)}{f'(v_n)}$$

Starting from $v_0 = \max\!\left(1.0,\; \frac{\eta P_{\text{tot}}}{C}\right)$ (the no-drag upper bound on climbs, or $5.0\text{ m/s}$ on flats), $f(v)$ is strictly increasing and convex for $v > 0$, so **3–4 iterations** reach $< 10^{-6}\text{ m/s}$ accuracy.

---

### 5.2 VAM (Velocità Ascensionale Media)

Defined by Dr. Michele Ferrari as vertical ascent rate in meters per hour ($\text{m/h}$):

$$\text{VAM} = \frac{\Delta z_{\text{meters}}}{\Delta t_{\text{hours}}} = \frac{\Delta z_{\text{meters}} \times 60}{\Delta t_{\text{minutes}}} = 3600 \cdot v \cdot \sin(\theta) = 3600 \cdot v \cdot \frac{GR}{\sqrt{1 + GR^2}}$$

For small-to-moderate grades ($\le 10\%$), $\sin\theta \approx GR$ within $0.5\%$, giving $\text{VAM} \approx 3600 \cdot v \cdot GR$.

#### Ferrari's Empirical $\text{W/kg}$ Shortcut (For Context / Sanity Checks Only)
$$\text{W/kg}_{\text{rider}} \approx \frac{\text{VAM}}{200 + (10 \times \% \text{ grade})}$$

Because Ferrari's rule ignores bike weight fraction, surface $C_{rr}$, altitude $\rho$, and rider mass scaling, WattClimb should always compute VAM directly from $v$ solved via Martin et al. (1998), using Ferrari's formula only as an order-of-magnitude sanity check (e.g., $4.0\text{ W/kg}$ on an $8\%$ grade gives $\text{VAM} \approx 4.0 \times 280 = 1{,}120\text{ m/h}$).

---

## 6. Gearing-to-Cadence Conversion & Cadence Viability

### 6.1 Wheel Circumference ($L$) by Tire Size
Standard ETRTO / CatEye reference wheel circumferences ([CatEye Manual Charts](https://www.cateye.com/); [Garmin Speed Sensor](https://www.garmin.com/)):

| Tire Label | ETRTO | Reference Circumference $L$ ($\text{mm}$) | $L$ ($\text{m}$) | Primary Discipline |
| :--- | :---: | :---: | :---: | :--- |
| **700 x 25c** | 25-622 | $2105\text{ mm}$ | $2.105\text{ m}$ | Classic road |
| **700 x 28c** | 28-622 | $2136\text{ mm}$ | $2.136\text{ m}$ | Modern road |
| **700 x 30c** | 30-622 | $2146\text{ mm}$ | $2.146\text{ m}$ | Endurance / all-road |
| **700 x 32c** | 32-622 | $2155\text{ mm}$ | $2.155\text{ m}$ | Endurance / light all-road |
| **700 x 38c** | 38-622 | $2180\text{ mm}$ | $2.180\text{ m}$ | Fast gravel |
| **700 x 40c** | 40-622 | $2200\text{ mm}$ | $2.200\text{ m}$ | Standard gravel |
| **700 x 45c** | 45-622 | $2242\text{ mm}$ | $2.242\text{ m}$ | Rough gravel |

*(Note: Loaded rolling circumference under rider weight is typically $\sim 0.5\text{–}1.5\%$ shorter depending on rim internal width and tire pressure; using nominal ETRTO $L$ is standard for planning.)*

### 6.2 Gear Ratio, Development, and Speed-to-RPM

Given front chainring tooth count $T_{\text{chainring}}$ and rear cassette cog tooth count $T_{\text{cog}}$:

$$\text{Gear Ratio } R = \frac{T_{\text{chainring}}}{T_{\text{cog}}}, \qquad \text{Meter Development } D_{\text{dev}} = L \cdot R \quad (\text{m/rev})$$

At ground speed $v$ ($\text{m/s}$), cadence in revolutions per minute ($\text{RPM}$) is:

$$\text{RPM} = \frac{60 \cdot v}{L \cdot R} = \frac{60 \cdot v \cdot T_{\text{cog}}}{L \cdot T_{\text{chainring}}}$$

Conversely, for a **Rider Profile**'s minimum comfortable cadence $\text{RPM}_{\min}$ and lowest available gear ratio $R_{\min} = T_{\text{chainring, min}} / T_{\text{cog, max}}$, the **minimum viable climbing speed** is:

$$v_{\min} = \frac{\text{RPM}_{\min} \cdot L \cdot R_{\min}}{60}$$

### 6.3 Physiological Cadence Norms & Steepest-Pitch Viability
- **Lucía et al. (2001, 2004)** ([PMID: 11474339](https://pubmed.ncbi.nlm.nih.gov/11474339/)) observed that while laboratory gross efficiency often peaks near $60\text{ RPM}$, Grand Tour professionals self-select **$90\text{–}92\text{ RPM}$** on flats/time trials and **$71 \pm 1\text{ RPM}$** on high mountain passes.
- **Sassi et al. (2009)** ([PMID: 19041974](https://pubmed.ncbi.nlm.nih.gov/19041974/)) showed a linear decrease in freely chosen cadence as road gradient increases ($0\% \to 12\%$), driven by reduced crank inertial load and gearing limits.
- **Torque vs. Cardiorespiratory Trade-off:** Dropping below $\sim 55\text{–}60\text{ RPM}$ shifts mechanical demand sharply toward high peak pedal torque ($\tau = \frac{P_{\text{tot}}}{2\pi \cdot \text{RPM}/60}$), accelerating fast-twitch fiber fatigue and knee/muscular strain.
- **Effort Window Viability Rule:** On any sub-segment of a **Climb**, if $v_{\text{predicted}} < v_{\min}$ (equivalently $\text{RPM} < \text{RPM}_{\min}$), that pitch fails the rider's cadence constraint and cannot be included in a valid **Effort Window** (or requires a lower gear / higher **Target Effort** wattage).

---

## 7. Worked Numerical Examples

### Example A: Road Climb ($8\%$ Smooth Asphalt at $1{,}000\text{ m}$ Elevation)

- **Rider Profile:** $m_{\text{rider}} = 70\text{ kg}$, $h_b = 178\text{ cm}$, $m_{\text{bike+gear}} = 8.5\text{ kg}$ $\implies m = 78.5\text{ kg}$; gearing lowest gear $34\text{T} / 30\text{T}$ ($R_{\min} = 1.1333$); tires `700x28c` ($L = 2.136\text{ m}$); $\text{RPM}_{\min} = 65\text{ RPM}$.
- **Target Effort:** $P_{\text{tot}} = 280\text{ W}$ ($4.0\text{ W/kg}$ rider), duration $20\text{ min}$.
- **Climb Segment:** $GR = 0.08$ ($8\%$, $\theta = \arctan(0.08) = 4.5739^\circ$), smooth asphalt ($C_{rr} = 0.0040$), elevation $h = 1{,}000\text{ m}$.

1. **Air Density & $C_d A$:**
   - ISA at $1{,}000\text{ m}$: $P = 89{,}875\text{ Pa}$, $T = 281.65\text{ K}$ ($8.50^\circ\text{C}$) $\implies \rho = 1.1116\text{ kg/m}^3$.
   - Scaled hoods $C_d A = 0.300 (70/75)^{0.425}(178/175)^{0.725} = 0.2949\text{ m}^2$; upright climbing ($\times 1.15$) $\implies C_d A \approx 0.340\text{ m}^2$, plus $F_w = 0.0044\text{ m}^2$.
2. **Cubic Coefficients ($\eta = 0.977$, $g = 9.80665\text{ m/s}^2$):**
   - $A = 0.5 \times 1.1116 \times (0.340 + 0.0044) = 0.19142\text{ kg/m}$
   - $B = 0.0087$
   - $C = 78.5 \times 9.80665 \times (0.0040 \cos\theta + \sin\theta) + 0.091 = 64.560\text{ N}$
   - $D = -0.977 \times 280 = -273.56\text{ W}$
3. **Speed Solution:**
   - **Newton-Raphson** (from $v_0 = 4.0\text{ m/s}$) converges in 2 iterations to **$v = 4.0402\text{ m/s}$ ($14.545\text{ km/h}$)**.
   - *(Cardano depressed cubic with $B=0$ gives $4.0471\text{ m/s}$ — $0.17\%$ difference.)*
4. **Power Partition:**
   - $P_g = 248.03\text{ W}$ ($88.6\%$), $P_a = 12.62\text{ W}$ ($4.5\%$), $P_{rr} = 12.40\text{ W}$ ($4.4\%$), $P_{bear} = 0.51\text{ W}$ ($0.2\%$), drivetrain loss $= 6.44\text{ W}$ ($2.3\%$). Sum $= 280.00\text{ W}$.
5. **VAM & Cadence:**
   - $\text{VAM} = 3600 \times 4.0402 \times \sin(4.5739^\circ) = \mathbf{1{,}159.9\text{ m/h}}$.
   - $\text{RPM} = \frac{60 \times 4.0402}{2.136 \times (34/30)} = \mathbf{100.1\text{ RPM}}$ (easily viable; even in $34/21$ it is $70.1\text{ RPM}$).

### Example B: Steep Gravel Pitch ($14\%$ Loose Gravel at $1{,}000\text{ m}$ Elevation)

Same **Rider Profile** and **Target Effort** ($280\text{ W}$), now on a $14\%$ loose gravel pitch ($GR = 0.14$, $C_{rr} = 0.014$, `700x40c` tires $L = 2.200\text{ m}$):

- **Solved Speed:** $v = \mathbf{2.308\text{ m/s}}$ ($8.31\text{ km/h}$); $\text{VAM} = \mathbf{1{,}151.9\text{ m/h}}$.
- **Road Gearing ($34\text{T}/30\text{T}$):** $\text{RPM} = \frac{60 \times 2.308}{2.200 \times 1.1333} = \mathbf{55.5\text{ RPM}} < 65\text{ RPM}$ $\implies$ **Fails cadence viability** ($v_{\min} = \frac{65 \times 2.200 \times 1.1333}{60} = 2.701\text{ m/s}$).
- **1x Gravel Gearing ($40\text{T}/44\text{T}$, $R = 0.9091$):** $\text{RPM} = \frac{60 \times 2.308}{2.200 \times 0.9091} = \mathbf{69.2\text{ RPM}} \ge 65\text{ RPM}$ $\implies$ **Passes cadence viability**.

---

## 8. Primary References

1. Martin, J. C., Milliken, D. L., Cobb, J. E., McFadden, K. L., & Coggan, A. R. (1998). *Validation of a Mathematical Model for Road Cycling Power*. Journal of Applied Biomechanics, 14(3), 276–291. https://doi.org/10.1123/jab.14.3.276
2. Heil, D. P. (2001). *Body mass scaling of projected frontal area in competitive cyclists*. European Journal of Applied Physiology, 85(3–4), 358–366. https://doi.org/10.1007/s004210100424 (PubMed: https://pubmed.ncbi.nlm.nih.gov/11560092/)
3. Grappe, F., Candau, R., Belli, A., & Rouillon, J. D. (1997). *Aerodynamic drag in field cycling with special reference to the Obree's position*. Ergonomics, 40(12), 1299–1311. https://doi.org/10.1080/014101397187449 (PubMed: https://pubmed.ncbi.nlm.nih.gov/9407335/)
4. Bassett, D. R. Jr., Kyle, C. R., Passfield, L., Broker, J. P., & Burke, E. R. (1999). *Comparing cycling world hour records, 1967–1996: modeling with empirical data*. Medicine & Science in Sports & Exercise, 31(11), 1665–1676. https://doi.org/10.1097/00005768-199911000-00025 (PubMed: https://pubmed.ncbi.nlm.nih.gov/10589872/)
5. Debraux, P., Grappe, F., Manolova, A. V., & Bertucci, W. (2011). *Aerodynamic drag in cycling: methods of assessment*. Sports Biomechanics, 10(3), 197–218. https://doi.org/10.1080/14763141.2011.592209
6. Bertucci, W. M., Rogier, S., & Reiser, R. F. (2013). *Evaluation of aerodynamic and rolling resistances in mountain-bike field conditions*. Journal of Sports Sciences, 31(14), 1606–1613. https://doi.org/10.1080/02640414.2013.792945
7. Tengattini, S., & Bigazzi, A. Y. (2018). *Physical characteristics and resistance parameters of typical urban cyclists*. Journal of Sports Sciences. https://doi.org/10.1080/02640414.2018.1458587
8. Baldissera, P., & Delprete, C. (2017). *Rolling resistance, vertical load and optimal number of wheels in human-powered vehicle design*. Proc. IMechE Part P: J. Sports Eng. Technol., 231(1), 33–42. https://doi.org/10.1177/1754337115625002
9. Lucía, A., Hoyos, J., & Chicharro, J. L. (2001). *Preferred pedalling cadence in professional cycling*. Medicine & Science in Sports & Exercise, 33(8), 1361–1366. https://doi.org/10.1097/00005768-200108000-00018 (PubMed: https://pubmed.ncbi.nlm.nih.gov/11474339/)
10. Sassi, A., Rampinini, E., Martin, D. T., & Morelli, A. (2009). *Effects of gradient and speed on freely chosen cadence: The key role of crank inertial load*. Journal of Biomechanics, 42(2), 171–177. https://doi.org/10.1016/j.jbiomech.2008.10.008 (PubMed: https://pubmed.ncbi.nlm.nih.gov/19041974/)
11. Wilson, D. G., & Schmidt, T. (2020). *Bicycling Science* (4th ed.). MIT Press. https://mitpress.mit.edu/9780262538404/bicycling-science/
12. SILCA — *Part 4B: Rolling Resistance and Impedance*: https://silca.cc/blogs/silca/part-4b-rolling-resistance-and-impedance
13. Bicycle Rolling Resistance — *Road & Gravel Tire Drum Test Database*: https://www.bicyclerollingresistance.com/
14. John Karrasch — *Real-World Off-Road & Gravel $C_{rr}$ Database (Chung Method)*: https://johnkarrasch.com/articles
15. CatEye — *Tire Size / Wheel Circumference Reference Charts*: https://www.cateye.com/

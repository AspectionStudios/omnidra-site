"""Run with egglog 14.0.0. Values here are finite, nonnegative and bounded.
Never associate/commute floating point sums or change the twilight formula.
The terminal is a Uint8ClampedArray store, so signed zero is immaterial.
"""
from egglog.bindings import EGraph
g=EGraph()
terms=g.parse_and_run_program("""
(datatype V (Day) (Night) (Rim) (Shade) (Gain) (Zero) (One)
 (Mul V V) (Add V V) (Inv V) (Smooth V))
(rewrite (Smooth (Zero)) (Zero))
(rewrite (Smooth (One)) (One))
(rewrite (Inv (One)) (Zero))
(rewrite (Inv (Zero)) (One))
(rewrite (Mul (Zero) x) (Zero))
(rewrite (Mul x (Zero)) (Zero))
(rewrite (Mul (One) x) x)
(rewrite (Add x (Zero)) x)
(rewrite (Add (Zero) x) x)
(let $day (Add (Add (Mul (Day) (Mul (Smooth (One)) (Shade)))
 (Mul (Night) (Mul (Inv (Smooth (One))) (Gain)))) (Rim)))
(let $night (Add (Add (Mul (Day) (Mul (Smooth (Zero)) (Shade)))
 (Mul (Night) (Mul (Inv (Smooth (Zero))) (Gain)))) (Rim)))
(run 8)
(extract $day)
(extract $night)
""")[-2:]
def extracted():
    return [t.termdag.to_string(t.term) for t in terms]
if __name__=='__main__':print(extracted())

# Only adjacent rules in one scope with identical declarations and validated
# selectors are candidates. The track uses new nodes and no synchronous child reads.
g=EGraph()
for v in g.parse_and_run_program("""
(datatype Style (Rule String String) (Adjacent Style Style) (Group String String String))
(rewrite (Adjacent (Rule x v) (Rule y v)) (Group x y v))
(let $css (Adjacent (Rule "#wrap15 header" "justify-content:flex-start")
                     (Rule "#wrap15 #nav15" "justify-content:flex-start")))
(datatype Events (Sorted) (ValidatedSorted))
(datatype DOM (Append) (Fragment))
(datatype Pass (TwoPass) (ByYear))
(datatype Plan (Render Events DOM Pass))
(let $view (Render (Sorted) (Append) (TwoPass)))
(rewrite (Sorted) (ValidatedSorted))
(rewrite (Append) (Fragment))
(rewrite (TwoPass) (ByYear))
(run 4)
(extract $css 2)
(extract $view)
""")[-2:]:
 if hasattr(v,'terms'): print([v.termdag.to_string(t) for t in v.terms])
 else: print(v.termdag.to_string(v.term))

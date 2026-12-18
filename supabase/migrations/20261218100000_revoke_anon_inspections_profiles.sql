-- Védelmi réteg: az `inspections` és a `profiles` táblán az `anon`-nak még volt táblajoga (az első két migráció nem vette el).
-- Az RLS-szabályok ma is kizárják (nincs anon-szabály, a tesztmátrix igazolja), de a jog sem kell: így egy későbbi,
-- elnézett szabály sem nyithatja meg a táblákat névtelenek előtt. Az app csak bejelentkezve éri el őket; a pilot működése nem változik.
revoke all on public.inspections, public.profiles from anon;

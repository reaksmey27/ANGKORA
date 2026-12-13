CREATE TABLE IF NOT EXISTS public.event_theme_templates (
  template_key TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  name_km TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  description_km TEXT NOT NULL DEFAULT '',
  theme_settings JSONB NOT NULL DEFAULT '{}'::JSONB
    CHECK (jsonb_typeof(theme_settings) = 'object'),
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.event_theme_templates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.event_theme_templates FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_theme_templates TO authenticated;

DROP POLICY IF EXISTS event_theme_templates_admin_all ON public.event_theme_templates;
CREATE POLICY event_theme_templates_admin_all
  ON public.event_theme_templates FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

INSERT INTO public.event_theme_templates
  (template_key, name, name_km, description, description_km, theme_settings, is_system)
VALUES
  ('christmas','Christmas','បុណ្យណូអែល','A festive Christmas storefront with falling snow.','រចនាប័ទ្មបុណ្យណូអែលជាមួយព្រិលធ្លាក់។','{"primaryColor":"#B91C1C","secondaryColor":"#15803D","backgroundColor":"#FEF2F2","textColor":"#450A0A","headerDesign":"festive","buttonStyle":"rounded","badgeStyle":"starburst","decoration":"christmas","animationEnabled":true,"animationSpeed":"slow"}',TRUE),
  ('khmer-new-year','Khmer New Year','បុណ្យចូលឆ្នាំថ្មីប្រពៃណីជាតិខ្មែរ','Khmer-inspired festive colors and traditional pattern.','ពណ៌ពិធីបុណ្យ និងលំនាំប្រពៃណីខ្មែរ។','{"primaryColor":"#9A3412","secondaryColor":"#FACC15","backgroundColor":"#FFF7ED","textColor":"#431407","headerDesign":"festive","buttonStyle":"pill","categoryCardStyle":"tiles","decoration":"khmer-pattern"}',TRUE),
  ('pchum-ben','Pchum Ben','បុណ្យភ្ជុំបិណ្ឌ','Warm colors and elegant Cambodian-inspired details.','ពណ៌កក់ក្តៅ និងការតុបតែងបែបខ្មែរ។','{"primaryColor":"#6D28D9","secondaryColor":"#F59E0B","backgroundColor":"#FAF5FF","textColor":"#2E1065","headerDesign":"centered","productCardStyle":"elevated","decoration":"khmer-pattern"}',TRUE),
  ('water-festival','Water Festival','ព្រះរាជពិធីបុណ្យអុំទូក','A river-blue theme for Bon Om Touk.','រចនាប័ទ្មពណ៌ខៀវសម្រាប់ព្រះរាជពិធីបុណ្យអុំទូក។','{"primaryColor":"#0369A1","secondaryColor":"#FACC15","backgroundColor":"#F0F9FF","textColor":"#0C4A6E","headerDesign":"festive","homepageBanner":"framed","buttonStyle":"pill","decoration":"water"}',TRUE),
  ('new-year','New Year','បុណ្យចូលឆ្នាំសកល','Bright celebration styling for the new year.','រចនាប័ទ្មអបអរសាទរឆ្នាំថ្មី។','{"primaryColor":"#1D4ED8","secondaryColor":"#FBBF24","backgroundColor":"#EFF6FF","textColor":"#172554","headerDesign":"centered","homepageLayout":"wide","decoration":"fireworks"}',TRUE),
  ('valentines-day','Valentine’s Day','បុណ្យនៃក្តីស្រឡាញ់','Romantic colors and floating-heart styling.','ពណ៌រ៉ូមែនទិក និងការតុបតែងរូបបេះដូង។','{"primaryColor":"#BE123C","secondaryColor":"#FB7185","backgroundColor":"#FFF1F2","textColor":"#4C0519","buttonStyle":"pill","productCardStyle":"elevated","decoration":"hearts"}',TRUE),
  ('black-friday','Black Friday','ប្រូម៉ូសិនថ្ងៃសុក្រខ្មៅ','High-contrast sale styling for major promotions.','រចនាប័ទ្មប្រូម៉ូសិនពណ៌ច្បាស់។','{"primaryColor":"#111827","secondaryColor":"#FBBF24","backgroundColor":"#F3F4F6","textColor":"#111827","buttonStyle":"square","productCardStyle":"outlined","badgeStyle":"starburst","decoration":"sale"}',TRUE),
  ('womens-day','International Women’s Day','ទិវានារីអន្តរជាតិ','A bright purple and rose celebration theme.','រចនាប័ទ្មពណ៌ស្វាយ និងផ្កាឈូក។','{"primaryColor":"#7E22CE","secondaryColor":"#EC4899","backgroundColor":"#FAF5FF","textColor":"#3B0764","headerDesign":"centered","categoryCardStyle":"tiles","decoration":"hearts"}',TRUE),
  ('independence-day','Independence Day','ទិវាបុណ្យឯករាជ្យជាតិ','Cambodian red and blue celebratory styling.','ការតុបតែងអបអរពណ៌ក្រហម និងខៀវ។','{"primaryColor":"#1E3A8A","secondaryColor":"#DC2626","backgroundColor":"#EFF6FF","textColor":"#172554","headerDesign":"festive","badgeStyle":"ribbon","decoration":"fireworks"}',TRUE),
  ('back-to-school','Back to School','ត្រឡប់ទៅសាលារៀន','A clear blue and orange back-to-school theme.','រចនាប័ទ្មពណ៌ខៀវ និងទឹកក្រូច។','{"primaryColor":"#1D4ED8","secondaryColor":"#F97316","backgroundColor":"#EFF6FF","textColor":"#172554","categoryCardStyle":"tiles","productCardStyle":"outlined","decoration":"sale"}',TRUE),
  ('halloween','Halloween','បុណ្យហាឡូវីន','A playful Halloween storefront with orange accents.','រចនាប័ទ្មហាឡូវីនពណ៌ទឹកក្រូច។','{"primaryColor":"#7C2D12","secondaryColor":"#F97316","backgroundColor":"#FFF7ED","textColor":"#431407","headerDesign":"festive","badgeStyle":"starburst","decoration":"halloween"}',TRUE),
  ('summer-sale','Summer Sale','ប្រូម៉ូសិនរដូវក្តៅ','Bright summer colors with a water-inspired banner.','ពណ៌រដូវក្តៅស្រស់ស្រាយ និងបដាបែបទឹក។','{"primaryColor":"#0E7490","secondaryColor":"#FACC15","backgroundColor":"#ECFEFF","textColor":"#164E63","buttonStyle":"pill","homepageBanner":"compact","decoration":"water"}',TRUE)
ON CONFLICT (template_key) DO NOTHING;

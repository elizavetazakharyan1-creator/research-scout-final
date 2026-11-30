CREATE TABLE public.profiles (
 id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 display_name text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_own_select ON public.profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
CREATE POLICY profiles_own_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (SELECT auth.uid()));
CREATE POLICY profiles_own_update ON public.profiles FOR UPDATE TO authenticated USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));
CREATE FUNCTION public.create_research_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN INSERT INTO public.profiles(id, display_name) VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name','')); RETURN NEW; END; $$;
CREATE TRIGGER create_research_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_research_profile();
CREATE TABLE public.research_projects (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 title text NOT NULL CHECK (length(trim(title)) > 0),
 description text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(id,user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_projects TO authenticated;
GRANT ALL ON public.research_projects TO service_role;
ALTER TABLE public.research_projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY projects_own ON public.research_projects FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE TABLE public.saved_papers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 project_id uuid NOT NULL,
 paper_id text NOT NULL,
 title text NOT NULL,
 authors text[] NOT NULL DEFAULT '{}',
 publication_year integer NOT NULL,
 doi text,
 source_url text,
 abstract text NOT NULL DEFAULT '',
 paper jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(project_id,paper_id,user_id),
 FOREIGN KEY(project_id,user_id) REFERENCES public.research_projects(id,user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_papers TO authenticated;
GRANT ALL ON public.saved_papers TO service_role;
ALTER TABLE public.saved_papers ENABLE ROW LEVEL SECURITY;
CREATE POLICY saved_papers_own ON public.saved_papers FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE TABLE public.research_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 project_id uuid NOT NULL,
 paper_id text,
 content text NOT NULL DEFAULT '',
 updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(project_id,user_id) REFERENCES public.research_projects(id,user_id) ON DELETE CASCADE,
 FOREIGN KEY(project_id,paper_id,user_id) REFERENCES public.saved_papers(project_id,paper_id,user_id) ON DELETE CASCADE
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_notes TO authenticated;
GRANT ALL ON public.research_notes TO service_role;
ALTER TABLE public.research_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY notes_own ON public.research_notes FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE TABLE public.research_topics (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 topic text NOT NULL CHECK(length(trim(topic)) > 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,topic)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_topics TO authenticated;
GRANT ALL ON public.research_topics TO service_role;
ALTER TABLE public.research_topics ENABLE ROW LEVEL SECURITY;
CREATE POLICY topics_own ON public.research_topics FOR ALL TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE INDEX projects_user_idx ON public.research_projects(user_id);
CREATE INDEX saved_papers_user_idx ON public.saved_papers(user_id);
CREATE INDEX notes_user_idx ON public.research_notes(user_id);
CREATE INDEX notes_project_paper_idx ON public.research_notes(project_id,paper_id,user_id);
CREATE INDEX topics_user_idx ON public.research_topics(user_id);
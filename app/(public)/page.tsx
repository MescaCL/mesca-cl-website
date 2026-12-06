import { Hero } from '@/components/sections/hero';
import { FeaturedWork } from '@/components/sections/featured-work';
import { NowBuilding } from '@/components/sections/now-building';
import { Stats } from '@/components/sections/stats';
import { JourneyPreview } from '@/components/sections/journey-preview';
import { LatestWriting } from '@/components/sections/latest-writing';
import { CtaBand } from '@/components/sections/cta-band';
import { getProfile, getSocialLinks, getHomepageMetadata, getHomepageSectionCopy, getSetting } from '@/lib/data';
import { getProjects, getPosts, getMilestones, getNowItems } from '@/lib/data/content';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const profile = await getProfile();
  const socialLinks = await getSocialLinks(true);
  const homepageMetadata = await getHomepageMetadata();
  const homepageSectionCopy = await getHomepageSectionCopy();
  const projects = await getProjects({ publishedOnly: true });
  const featuredProjects = await getProjects({ publishedOnly: true, featuredOnly: true });
  const posts = (await getPosts({ publishedOnly: true })).filter((post) => post.post_type !== 'book').slice(0, 3);
  const milestones = await getMilestones();
  const nowItems = await getNowItems();
  const [projectsLabel, postsLabel, milestonesLabel, yearsLabel] = await Promise.all([
    getSetting('homepage_stats_projects_label'),
    getSetting('homepage_stats_posts_label'),
    getSetting('homepage_stats_milestones_label'),
    getSetting('homepage_stats_years_label'),
  ]);

  const yearsActive = Math.max(
    1,
    new Date().getFullYear() - (profile?.created_at ? new Date(profile.created_at).getFullYear() : new Date().getFullYear() - 1)
  );

  return (
    <>
      <Hero profile={profile} socialLinks={socialLinks} metadata={homepageMetadata} />
      <Stats
        projects={projects.length}
        posts={(await getPosts({ publishedOnly: true })).filter((post) => post.post_type !== 'book').length}
        milestones={milestones.length}
        yearsActive={yearsActive}
        labels={{
          projects: projectsLabel ?? '',
          posts: postsLabel ?? '',
          milestones: milestonesLabel ?? '',
          yearsActive: yearsLabel ?? '',
        }}
      />
      <FeaturedWork
        projects={featuredProjects.length > 0 ? featuredProjects : projects.slice(0, 6)}
        copy={homepageSectionCopy.featured_work}
      />
      <NowBuilding items={nowItems} copy={homepageSectionCopy.now_building} />
      <JourneyPreview milestones={milestones} copy={homepageSectionCopy.journey_preview} />
      <LatestWriting posts={posts} copy={homepageSectionCopy.latest_writing} />
      <CtaBand profile={profile} />
    </>
  );
}
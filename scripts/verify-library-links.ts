import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function verifyYouTubeOEmbed(videoId: string): Promise<{ ok: boolean; status: number; title?: string }> {
  const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${encodeURIComponent(
    videoId
  )}&format=json`;
  const res = await fetch(url);
  if (!res.ok) {
    return { ok: false, status: res.status };
  }
  const data = (await res.json()) as { title?: string };
  return { ok: true, status: res.status, title: data.title };
}

async function main() {
  const lectures = await prisma.catalogItem.findMany({
    where: { youtubeVideoId: { not: null } },
    select: { externalId: true, youtubeVideoId: true, titleEn: true },
    orderBy: { externalId: "asc" },
  });

  if (lectures.length === 0) {
    console.log("No YouTube lectures found in CatalogItem.");
    return;
  }

  let failures = 0;
  for (const item of lectures) {
    const id = item.youtubeVideoId!;
    const result = await verifyYouTubeOEmbed(id);
    if (result.ok) {
      console.log(`PASS [200] ${item.externalId} (${id}) -> "${result.title ?? item.titleEn}"`);
    } else {
      failures += 1;
      console.error(`FAIL [${result.status}] ${item.externalId} (${id}) -> ${item.titleEn}`);
    }
  }

  if (failures > 0) {
    console.error(`\n${failures} YouTube lecture link(s) failed oEmbed verification.`);
    process.exit(1);
  }
  console.log(`\nAll ${lectures.length} YouTube lecture links verified via oEmbed (HTTP 200).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

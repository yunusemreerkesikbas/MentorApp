/** iOS universal links: invite links open the app (`ios.associatedDomains` in apps/mobile). */
export function GET() {
  return Response.json(
    {
      applinks: {
        details: [
          {
            appIDs: ["QPS4C2DR25.com.puhukoc.app"],
            components: [{ "/": "/davet/*" }, { "/": "/en/invite/*" }],
          },
        ],
      },
    },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}

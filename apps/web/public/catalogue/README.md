# Catalogue static assets (preview)

Local, CDN-shaped layout for Vercel preview until AWS/S3 staging is approved.

```
catalogue/
  brand/      logos + hero photography
  products/   one verified image per matched product slug
```

Rules:

- Filename = product `slug` + extension
- Only verified pack matches
- Do not place private agent or distributor documents here

# Inter Latin

Inter 4.001, [SIL Open Font License 1.1](../../../public/licenses/inter.txt).
Fontsource's standard variable file includes weights 100–900. We keep 400–700 and
the entire optical size axis. Regenerate from this directory when updating Inter:

```sh
curl -fL https://cdn.jsdelivr.net/fontsource/fonts/inter:vf@5.3.0/latin-standard-normal.woff2 -o inter-source.woff2
uvx --from fonttools==4.69.1 --with brotli==1.2.1 fonttools varLib.instancer inter-source.woff2 wght=400:700 --no-recalc-timestamp -o inter-latin.woff2
```

Only commit the resulting `inter-latin.woff2`. Astro fingerprints and preloads it.

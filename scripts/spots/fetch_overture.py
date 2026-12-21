"""Download the Overture Maps places that fall inside Togo.

Overture publishes its places theme as GeoParquet on a public S3 bucket
(CDLA-Permissive-2.0). The files are spatially sorted, so we read only the
row groups whose bounding box statistics overlap Togo, over plain HTTPS
range requests. Output: a pickle of the Togo rows (country code TG).

    python3 scripts/spots/fetch_overture.py 2026-12-16.0 /tmp/overture-tg.pkl
"""
import io
import pickle
import re
import sys

import pyarrow as pa
import pyarrow.parquet as pq
import requests

BUCKET = "https://overturemaps-us-west-2.s3.amazonaws.com/"
# Togo's bounding box (west, east, south, north).
W, E, S, N = -0.15, 1.81, 6.10, 11.14
COLUMNS = ["id", "confidence", "websites", "phones", "socials", "addresses", "names",
           "sources", "operating_status", "basic_category", "taxonomy", "bbox"]

session = requests.Session()


class RangeFile(io.RawIOBase):
    """A read-only, seekable file backed by HTTP range requests."""

    def __init__(self, url):
        self.url, self.pos = url, 0
        self.size = int(session.head(url).headers["Content-Length"])

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = offset if whence == 0 else self.pos + offset if whence == 1 else self.size + offset
        return self.pos

    def readinto(self, buf):
        n = min(len(buf), self.size - self.pos)
        if n <= 0:
            return 0
        data = session.get(self.url, headers={"Range": f"bytes={self.pos}-{self.pos + n - 1}"}).content
        buf[: len(data)] = data
        self.pos += len(data)
        return len(data)


def main(release, out):
    listing = session.get(BUCKET, params={"list-type": "2", "prefix": f"release/{release}/theme=places/type=place/"}).text
    keys = re.findall(r"<Key>([^<]+\.parquet)</Key>", listing)
    tables = []
    for key in keys:
        pf = pq.ParquetFile(io.BufferedReader(RangeFile(BUCKET + key), buffer_size=4 << 20))
        md = pf.metadata
        col = {md.schema.column(i).path: i for i in range(md.num_columns)}
        groups = []
        for g in range(md.num_row_groups):
            stat = lambda name: md.row_group(g).column(col[name]).statistics
            if stat("bbox.xmin").min <= E and stat("bbox.xmax").max >= W and stat("bbox.ymin").min <= N and stat("bbox.ymax").max >= S:
                groups.append(g)
        print(key.rsplit("/", 1)[-1][:10], "row groups:", groups, flush=True)
        if groups:
            tables.append(pf.read_row_groups(groups, columns=COLUMNS))
    rows = pa.concat_tables(tables).to_pylist()
    togo = [r for r in rows if r["addresses"] and r["addresses"][0]["country"] == "TG"]
    pickle.dump(togo, open(out, "wb"))
    print(len(togo), "places in Togo")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])

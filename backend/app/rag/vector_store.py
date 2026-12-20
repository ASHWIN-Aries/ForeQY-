import hashlib
import re
from typing import Any, Optional
import numpy as np
import chromadb
from chromadb import Documents, EmbeddingFunction, Embeddings
from chromadb.config import Settings as ChromaSettings
from app.config import settings

_client: Optional[chromadb.PersistentClient] = None
COLLECTION_NAME = "foreqy_evidence"


class ForensicEmbeddingFunction(EmbeddingFunction[Documents]):
    """
    Fast, deterministic, zero-download local embedding function combining
    word unigrams, word bigrams, and character trigrams into an L2-normalized
    512-dimensional vector for ChromaDB cosine similarity search.
    """

    def __init__(self, dim: int = 512) -> None:
        self.dim = dim

    @staticmethod
    def name() -> str:
        return "forensic_hash_ef"

    def get_config(self) -> dict[str, Any]:
        return {"dim": self.dim}

    @classmethod
    def build_from_config(cls, config: dict[str, Any]) -> "ForensicEmbeddingFunction":
        return cls(dim=int(config.get("dim", 512)))

    def _embed_one(self, text: str) -> list[float]:
        vec = np.zeros(self.dim, dtype=np.float32)
        words = re.findall(r"[a-z0-9\-:]+", text.lower())
        if not words:
            vec[0] = 1.0
            return vec.tolist()

        features: list[tuple[str, float]] = []
        for w in words:
            features.append((f"w:{w}", 2.0))
            if len(w) >= 3:
                for i in range(len(w) - 2):
                    features.append((f"c:{w[i:i+3]}", 0.5))
        for i in range(len(words) - 1):
            features.append((f"b:{words[i]}_{words[i+1]}", 1.5))

        for feat, weight in features:
            h = int.from_bytes(hashlib.blake2b(feat.encode("utf-8"), digest_size=4).digest(), "little")
            idx = h % self.dim
            sign = 1.0 if ((h >> 31) & 1) == 0 else -1.0
            vec[idx] += sign * weight

        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec /= norm
        else:
            vec[0] = 1.0
        return vec.tolist()

    def __call__(self, input: Documents) -> Embeddings:
        return [self._embed_one(doc) for doc in input]


_embedding_fn = ForensicEmbeddingFunction()


def get_chroma_client() -> chromadb.PersistentClient:
    global _client
    if _client is None:
        _client = chromadb.PersistentClient(
            path=str(settings.CHROMA_PERSIST_DIR),
            settings=ChromaSettings(anonymized_telemetry=False),
        )
    return _client


def get_evidence_collection():
    client = get_chroma_client()
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=_embedding_fn,
        metadata={"hnsw:space": "cosine"},
    )


def index_evidence_chunks(
    evidence_id: int,
    evidence_code: str,
    case_id: int,
    filename: str,
    category: str,
    chunks: list[dict[str, Any]],
) -> None:
    if not chunks:
        return

    collection = get_evidence_collection()
    ids = [f"ev_{evidence_id}_ch_{c['chunk_index']}" for c in chunks]
    documents = [c["text"] for c in chunks]
    metadatas = [
        {
            "evidence_id": int(evidence_id),
            "evidence_code": str(evidence_code),
            "case_id": int(case_id),
            "filename": str(filename),
            "category": str(category),
            "chunk_index": int(c["chunk_index"]),
            "page_number": int(c["page_number"]) if c["page_number"] is not None else 1,
        }
        for c in chunks
    ]

    collection.upsert(ids=ids, documents=documents, metadatas=metadatas)


def query_case_evidence(
    case_id: int,
    query_text: str,
    top_k: int = 6,
) -> list[dict[str, Any]]:
    """
    Retrieve relevant evidence chunks strictly filtered by case_id.
    """
    collection = get_evidence_collection()
    count = collection.count()
    if count == 0:
        return []

    results = collection.query(
        query_texts=[query_text],
        n_results=min(top_k, count),
        where={"case_id": int(case_id)},
        include=["documents", "metadatas", "distances"],
    )

    docs = results.get("documents", [[]])[0]
    metas = results.get("metadatas", [[]])[0]
    dists = results.get("distances", [[]])[0]

    items: list[dict[str, Any]] = []
    for doc, meta, dist in zip(docs, metas, dists):
        items.append(
            {
                "text": doc,
                "evidence_id": meta.get("evidence_id"),
                "evidence_code": meta.get("evidence_code"),
                "case_id": meta.get("case_id"),
                "filename": meta.get("filename"),
                "category": meta.get("category"),
                "chunk_index": meta.get("chunk_index"),
                "page_number": meta.get("page_number"),
                "distance": float(dist) if dist is not None else 1.0,
            }
        )
    return items


def delete_evidence_vectors(evidence_id: int) -> None:
    collection = get_evidence_collection()
    try:
        collection.delete(where={"evidence_id": int(evidence_id)})
    except Exception:
        pass

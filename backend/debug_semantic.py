import numpy as np
from core.ithenticate import extract_pdf_text, split_into_paragraphs, encode_paragraphs, PARAPHRASE_THRESHOLD

with open('debug_out.txt', 'w', encoding='utf-8') as f:
    ref_pdf = r'..\reference_document.pdf'
    chk_pdf = r'..\checking_document.pdf'

    ref_text = extract_pdf_text(ref_pdf)
    chk_text = extract_pdf_text(chk_pdf)

    ref_p = split_into_paragraphs(ref_text['raw_text'])
    chk_p = split_into_paragraphs(chk_text['raw_text'])

    ref_emb = encode_paragraphs(ref_p)
    chk_emb = encode_paragraphs(chk_p)

    sim = np.matmul(chk_emb, ref_emb.T)

    f.write('--- COSINE SCORES ---\n')
    f.write(f'SHAPES: {sim.shape}\n')
    above = 0
    for q_idx in range(sim.shape[0]):
        best_idx = int(np.argmax(sim[q_idx]))
        score = float(sim[q_idx, best_idx])
        f.write(f'chk[{q_idx}] vs ref[{best_idx}] (Best): {score:.4f}\n')
        if score >= PARAPHRASE_THRESHOLD:
            above += 1

    f.write(f'\n--- SUMMARY ---\n')
    f.write(f'Pairs > {PARAPHRASE_THRESHOLD}: {above}\n')

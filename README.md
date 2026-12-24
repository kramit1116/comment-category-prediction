# Comment category prediction

Sorts comments under news stories into four categories. My Machine Learning project at IIT Madras (2026), made for a Kaggle competition, with a page
where you can type a comment and watch the model decide.

**[Try it](https://comment-sorter.vercel.app)**

![A comment on paper with the words that decided marked in orange, and four trays below it](docs/screenshot.png)

## The problem

198,000 comments with votes, emoticon counts, group labels and two unnamed columns. The competition only numbers the categories. The words that
decide them show what they are:

| Category | What it holds | Share |
|---|---|---|
| 0 | ordinary comments | 57.7% |
| 1 | comments about a group: religion, race, gender | 8.0% |
| 2 | insults | 31.5% |
| 3 | threats | 2.8% |

The score is macro-F1, so the rare threats count as much as everything else.

## Results

On a held-out fifth of the training data (39,600 comments, stratified, seed 42):

| Model | Sees | Macro-F1 |
|---|---|---|
| Logistic regression, 8,000 words and pairs (runs on the page) | words | 0.667 |
| SGD classifier, 60,000 words and pairs | words | 0.695 |
| LightGBM with word and character TF-IDF, dates, votes and the other columns | everything | 0.834 |

The first two come from `notebook/words_only.py`, run on Kaggle on 24 December 2026 (`results/words_only_2026-12-24.json`). The last one is the
model I submitted (`notebook/comment-category-prediction.ipynb`).

## What it gets wrong

- **It punishes names.** "My new neighbour brought us soup" is 2% likely to be about a group. With "Muslim" in place of "new" it is 99%. The training
  comments that name a group are often attacks on it, so the name itself became the signal. "The black cat sleeps on the white sofa" fails the same way.
- It can't read jokes: "that film killed me" is a threat to it. It can't read "not" either.
- Threats are the weakest category (F1 0.50 from words alone): there are few of them.
- Much of the 0.834 comes from columns that a real site would not have at the moment somebody posts.

It should never hide anybody's comment on its own.

## Run it

```
cd site
npm install
npm run dev      # the page
npm test         # the model in the browser against a hand calculation and the examples above
```

The notebook needs the competition's data and runs on Kaggle. The data isn't in this repository, because the competition doesn't allow sharing it.

MIT licence. The typeface is Bricolage Grotesque (OFL).

// AI notes, part 1: what ML is, data, neurons, metrics, statistics, embeddings, RAG.
export default {
  'ml-basics': {
    icon: '🤖',
    title: 'What machine learning is',
    summary: 'Machine learning means a program learns patterns from examples, instead of a person writing every rule by hand.',
    sections: [
      {
        heading: 'Rules vs learning',
        text: 'Normal code: you write the rules, the computer applies them. Machine learning: you give many examples with answers, and the computer finds the rules (a model) itself. Then it uses the model on new data.',
        example: 'Teaching a child what a mango is: you do not give a definition, you show many mangoes. Soon they recognise a mango they have never seen.',
      },
      {
        heading: 'Three kinds of learning',
        text: [
          'Supervised: examples come with answers (labels). "This email is spam."',
          'Unsupervised: no answers; find groups or structure. "Group these customers by habits."',
          'Reinforcement: an agent tries actions and learns from rewards. "Win this game."',
        ],
      },
      {
        heading: 'Training and testing',
        text: 'Split data into a training set (to learn from) and a test set (kept hidden until the end). A model is only good if it does well on data it has never seen.',
        example: 'A student who memorised last year\'s paper word for word may fail this year\'s paper with new questions. The test set is this year\'s paper.',
      },
    ],
    remember: ['Model = rules learnt from data.', 'Always test on unseen data.', 'More good data usually beats a fancier algorithm.'],
    mistakes: ['Testing on the same data you trained on.', 'Using biased or messy data and trusting the result.'],
  },

  'llm-basics': {
    icon: '💬',
    title: 'Large language models',
    summary: 'A large language model (LLM) is a neural network trained on huge amounts of text to predict the next word. That one skill, at scale, lets it answer, summarise, translate and write code.',
    sections: [
      {
        heading: 'Next-token prediction',
        text: 'Text is cut into tokens (word pieces). Given the tokens so far, the model gives a probability for every possible next token, picks one, adds it, and repeats.',
        example: 'Phone keyboard suggestions, but trained on a big share of the internet and books, so it can continue a whole essay instead of one word.',
      },
      {
        heading: 'Context window',
        text: 'The model only "sees" a limited number of tokens at once: your prompt plus its answer so far. It has no memory between chats unless the app sends the earlier messages again.',
      },
      {
        heading: 'Strengths and limits',
        text: 'Great at language, patterns, drafting and explaining. But it can state wrong facts confidently (hallucination), its knowledge stops at a cut-off date, and it can be weak at exact maths unless it uses tools.',
      },
    ],
    remember: ['Tokens, not words.', 'It predicts likely text; it does not look facts up unless given tools or documents.', 'Check important facts.'],
    mistakes: ['Treating LLM output as always correct.', 'Pasting private data into public tools.'],
  },

  classification: {
    icon: '🏷',
    title: 'Classification',
    summary: 'Classification is predicting a category: spam or not spam, cat or dog, which digit is in an image.',
    sections: [
      {
        heading: 'Classes and probabilities',
        text: 'A classifier usually outputs a probability for each class, then picks the highest, or uses a threshold ("spam if more than 0.8"). Binary means two classes; multi-class means more.',
        example: 'Sorting mangoes at a market into "ripe", "almost ripe" and "raw" by colour, smell and feel.',
      },
      {
        heading: 'Choosing the threshold',
        text: 'A lower threshold catches more positives but raises more false alarms; a higher threshold is stricter but misses some. The right choice depends on which mistake costs more.',
        example: 'A cancer screening test should rather raise a false alarm than miss a real case; a spam filter should rather let one spam through than hide an important email.',
      },
    ],
    remember: ['Output = class or probabilities.', 'Imbalanced classes make accuracy misleading.', 'Logistic regression, decision trees and neural networks can all classify.'],
    mistakes: ['Judging a fraud detector by accuracy when 99.9% of cases are not fraud.'],
  },

  'python-data': {
    icon: '🐼',
    title: 'Python for data',
    summary: 'Most AI work happens in Python with NumPy (fast arrays), pandas (tables) and Matplotlib (charts).',
    sections: [
      {
        heading: 'NumPy',
        text: 'NumPy arrays do maths on whole arrays at once (vectorisation) in fast C code, instead of Python loops. Broadcasting lets you combine arrays of different shapes.',
        example: 'Instead of adding 10 marks to each student one by one, you announce "everyone gets +10" once.',
        code: 'import numpy as np\nmarks = np.array([62, 75, 88])\nmarks + 10            # [72, 85, 98]\nmarks.mean()          # 75.0\nmarks[marks > 70]     # [75, 88]',
      },
      {
        heading: 'pandas',
        text: 'A DataFrame is a table with named columns. You can filter rows, group and summarise, fill missing values and join tables, much like Excel but with code.',
        code: 'import pandas as pd\ndf = pd.read_csv("students.csv")\ndf[df["city"] == "Pune"]\ndf.groupby("branch")["cgpa"].mean()\ndf["cgpa"].fillna(df["cgpa"].median())',
      },
      {
        heading: 'Look at the data first',
        text: 'Before any model: check `df.head()`, `df.describe()`, missing values and a few charts. Most problems are found here.',
      },
    ],
    remember: ['Vectorise: avoid Python loops over rows.', '`shape` tells you the dimensions.', 'Clean data before modelling.'],
    mistakes: ['Looping over DataFrame rows for maths.', 'Ignoring missing values.'],
  },

  'activation-functions': {
    icon: '⚡',
    title: 'Neurons and activation functions',
    summary: 'An artificial neuron multiplies inputs by weights, adds them up with a bias, and passes the total through an activation function that decides its output.',
    sections: [
      {
        heading: 'One neuron',
        text: 'output = activation(w₁x₁ + w₂x₂ + … + b). The weights say how important each input is. Training adjusts the weights.',
        example: 'Deciding to go out: rain (weight −5), friends coming (+3), exams tomorrow (−4). You add up the reasons, and go if the total crosses a line.',
      },
      {
        heading: 'Why activation functions',
        text: 'Without them, stacking layers is still just one big straight-line function. Non-linear activations let networks learn curves and complex patterns.',
      },
      {
        heading: 'Common ones',
        text: [
          'ReLU: max(0, x). Simple and fast; the default in hidden layers.',
          'Sigmoid: squeezes to 0–1; used for yes/no probabilities.',
          'Softmax: turns a list of scores into probabilities that add up to 1; used for multi-class outputs.',
          'Tanh: squeezes to −1 to 1.',
        ],
        code: 'import numpy as np\nrelu = lambda x: np.maximum(0, x)\nsigmoid = lambda x: 1 / (1 + np.exp(-x))',
      },
    ],
    remember: ['ReLU in hidden layers.', 'Sigmoid for binary output, softmax for multi-class.', 'Non-linearity is what gives depth its power.'],
    mistakes: ['Using sigmoid in deep hidden layers, causing vanishing gradients.'],
  },

  metrics: {
    icon: '🎯',
    title: 'Metrics: accuracy, precision, recall',
    summary: 'Metrics measure how good a model is. Accuracy alone can lie; precision and recall tell you which kinds of mistakes it makes.',
    sections: [
      {
        heading: 'The confusion matrix',
        text: 'True positives (TP, correctly caught), false positives (FP, false alarms), false negatives (FN, missed), true negatives (TN, correctly ignored).',
        example: 'A metal detector at a mall: catching a real knife is TP; beeping at a belt buckle is FP; missing a real knife is FN.',
      },
      {
        heading: 'Precision and recall',
        text: [
          'Precision = TP / (TP + FP): of everything flagged, how much was right?',
          'Recall = TP / (TP + FN): of all real positives, how many did we catch?',
          'F1 is their harmonic mean, a single balanced number.',
        ],
        code: 'precision = tp / (tp + fp)\nrecall    = tp / (tp + fn)\nf1 = 2 * precision * recall / (precision + recall)',
      },
      {
        heading: 'Regression metrics',
        text: 'For numbers instead of classes: MAE (average absolute error, easy to read), RMSE (punishes big errors more), and R² (how much of the variation the model explains).',
      },
    ],
    remember: ['Imbalanced data → look at precision/recall, not accuracy.', 'High recall: miss nothing. High precision: no false alarms.', 'Pick the metric before training.'],
    mistakes: ['Reporting 99% accuracy on data that is 99% one class.'],
  },

  statistics: {
    icon: '📊',
    title: 'Statistics and probability',
    summary: 'Statistics summarises data and measures uncertainty. ML is built on it: averages, spread, distributions and probabilities.',
    sections: [
      {
        heading: 'Centre and spread',
        text: 'Mean (average), median (middle value) and mode (most common). Variance and standard deviation measure how spread out values are. The median is robust: one billionaire does not move it.',
        example: 'Average salary in a room of 9 students and one CEO is huge, but the median salary still tells you about the students.',
      },
      {
        heading: 'Probability',
        text: 'P(A) is between 0 and 1. Conditional probability P(A | B) is the chance of A given that B happened. Bayes\' rule flips it: P(A | B) = P(B | A) · P(A) / P(B).',
        example: 'If it is cloudy, the chance of rain is higher than on an average day. That is P(rain | cloudy) vs P(rain).',
      },
      {
        heading: 'Distributions and correlation',
        text: 'The normal (bell curve) distribution is common: about 68% of values lie within one standard deviation of the mean. Correlation measures how two things move together, but correlation is not causation.',
        example: 'Ice-cream sales and drowning both rise in summer. Ice-cream does not cause drowning; hot weather drives both.',
      },
    ],
    remember: ['Median beats mean when there are outliers.', 'Correlation ≠ causation.', 'Bigger samples give more reliable estimates.'],
    mistakes: ['Drawing conclusions from tiny samples.', 'Ignoring outliers without looking at them.'],
  },

  embeddings: {
    icon: '🧭',
    title: 'Embeddings',
    summary: 'An embedding turns a word, sentence, image or user into a list of numbers (a vector), placed so that similar things end up close together.',
    sections: [
      {
        heading: 'Meaning as position',
        text: 'A model learns where to place each item in a space of hundreds of dimensions. "King" lands near "queen", and "chai" near "coffee". Distance in that space means difference in meaning.',
        example: 'A map of a city: restaurants serving similar food cluster in the same street. If you liked one, the ones nearby are good suggestions.',
      },
      {
        heading: 'Measuring similarity',
        text: 'Cosine similarity compares the direction of two vectors: 1 means same direction (very similar), 0 means unrelated.',
        code: 'import numpy as np\ndef cosine(a, b):\n    return a @ b / (np.linalg.norm(a) * np.linalg.norm(b))',
      },
      {
        heading: 'Uses',
        text: 'Semantic search ("find notes about recursion" even if the word is not there), recommendations, grouping similar items, and RAG for chatbots.',
      },
    ],
    remember: ['Embedding = meaning as a vector.', 'Close vectors = similar meaning.', 'Use the same embedding model for queries and documents.'],
    mistakes: ['Comparing vectors made by two different models.'],
  },

  'feature-scaling': {
    icon: '📐',
    title: 'Data prep and feature scaling',
    summary: 'Models work best when inputs are clean and on similar scales. Data preparation is often most of the work in a real ML project.',
    sections: [
      {
        heading: 'Why scale',
        text: 'If one feature is salary (in lakhs) and another is age (in years), distance-based and gradient-based models treat salary as far more important just because its numbers are bigger.',
        example: 'Comparing two runners, one timed in seconds and the other in minutes: you must convert to the same unit before saying who is faster.',
      },
      {
        heading: 'Two common methods',
        text: [
          'Standardisation: (x − mean) / std, giving mean 0 and std 1.',
          'Min-max normalisation: (x − min) / (max − min), giving values from 0 to 1.',
        ],
        code: 'from sklearn.preprocessing import StandardScaler\nscaler = StandardScaler().fit(X_train)   # learn from training data only\nX_train = scaler.transform(X_train)\nX_test = scaler.transform(X_test)',
      },
      {
        heading: 'Other preparation',
        text: 'Fill or drop missing values, turn categories into numbers (one-hot encoding), and remove duplicates. Tree models like random forests do not need scaling.',
      },
    ],
    remember: ['Fit the scaler on training data only.', 'KNN, SVM, neural nets need scaling; trees do not.', 'Garbage in, garbage out.'],
    mistakes: ['Data leakage: scaling with statistics from the test set.'],
  },

  rag: {
    icon: '📚',
    title: 'RAG (retrieval-augmented generation)',
    summary: 'RAG gives an LLM the right documents at question time, so it answers from your data instead of guessing from memory.',
    sections: [
      {
        heading: 'How it works',
        text: '1) Split your documents into chunks and store their embeddings. 2) When a question comes, embed it and find the most similar chunks. 3) Put those chunks into the prompt and ask the model to answer using them.',
        example: 'An open-book exam: instead of answering from memory, the student first finds the right pages, then writes the answer from them.',
      },
      {
        heading: 'Why use it',
        text: 'The model can use private or very recent information, answers can cite their source, and you avoid retraining the model every time the data changes.',
      },
      {
        heading: 'What makes it good',
        text: 'Sensible chunk sizes, good retrieval (sometimes mixing keyword and vector search), and a prompt that says "answer only from the context; say you do not know otherwise".',
      },
    ],
    remember: ['Retrieve, then generate.', 'Bad retrieval → bad answers.', 'Ask for sources in the answer.'],
    mistakes: ['Chunks so small they lose meaning, or so big they drown the question.'],
  },
};

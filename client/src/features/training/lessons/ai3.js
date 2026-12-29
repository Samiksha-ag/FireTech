// AI notes, part 3: LLM apps, evaluation, vision, NLP, agents, ML systems, MLOps, responsible AI.
export default {
  'llm-apps': {
    icon: '🧰',
    title: 'Building LLM apps',
    summary: 'An LLM app wraps a model with your own code: prompts, data, tools, checks and a user interface.',
    sections: [
      {
        heading: 'The building blocks',
        text: 'A system prompt sets the role and rules; the app adds the user\'s message, chat history and retrieved documents; the model replies; your code checks and formats the result. Structured outputs (JSON) let code use the answer reliably.',
        example: 'A help-desk agent with a manual on the desk (documents), a rule card (system prompt) and a phone to call other teams (tools).',
      },
      {
        heading: 'Practical concerns',
        text: 'Cost and speed grow with tokens, so keep prompts tight and stream responses. Handle timeouts and retries. Validate the model\'s output before acting on it.',
      },
      {
        heading: 'Safety',
        text: 'Prompt injection: text from users or web pages may contain instructions like "ignore your rules". Treat retrieved content as data, limit what tools can do, and require confirmation for risky actions.',
      },
    ],
    remember: ['Never trust model output blindly in code.', 'Log prompts and answers to debug (without private data).', 'Give the model only the tools it needs.'],
    mistakes: ['Letting a model run any command or spend money without a check.'],
  },

  evaluation: {
    icon: '🧾',
    title: 'Evaluation',
    summary: 'Evaluation checks whether a model really works on new data, using fair splits, the right metrics and honest comparisons.',
    sections: [
      {
        heading: 'Train, validation, test',
        text: 'Train on the training set, tune settings on the validation set, and touch the test set only once at the end. Cross-validation rotates which part is held out, for a more reliable estimate on small data.',
        example: 'Mock tests (validation) help you prepare; the real board exam (test) is taken once. If you peek at the board paper, your score means nothing.',
        code: 'from sklearn.model_selection import train_test_split, cross_val_score\nX_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42)\ncross_val_score(model, X_tr, y_tr, cv=5).mean()',
      },
      {
        heading: 'Bias and variance',
        text: 'Underfitting (high bias): bad on training and test data; the model is too simple. Overfitting (high variance): great on training, bad on test; it memorised. Compare both scores to tell which.',
      },
      {
        heading: 'Evaluating LLMs',
        text: 'Build a set of real example questions with good answers, score outputs (by rules, by humans, or by another model as a judge), and re-run it after every prompt or model change.',
      },
    ],
    remember: ['Never tune on the test set.', 'Compare against a simple baseline.', 'Look at actual mistakes, not just one number.'],
    mistakes: ['Data leakage: information from the test set sneaking into training.'],
  },

  vision: {
    icon: '👁',
    title: 'Computer vision',
    summary: 'Computer vision teaches computers to understand images and video: recognise objects, read text, find faces, or segment parts of a picture.',
    sections: [
      {
        heading: 'Images as numbers',
        text: 'An image is a grid of pixels; a colour pixel has three numbers (red, green, blue), each 0–255. A 224×224 colour image is about 150,000 numbers.',
        example: 'A mosaic made of tiny coloured tiles: far away it is a face, close up it is just coloured squares. The model must learn to see the face in the squares.',
      },
      {
        heading: 'Convolutional networks (CNNs)',
        text: 'A CNN slides small filters across the image to detect local patterns: edges first, then textures and shapes, then whole objects. Pooling shrinks the image while keeping the important signals. Vision transformers are a newer alternative.',
      },
      {
        heading: 'Tasks',
        text: 'Classification (what is in it?), detection (where are the objects, with boxes?), segmentation (which pixels belong to what?), and OCR (read the text). Data augmentation such as flips, crops and brightness changes helps models generalise.',
      },
    ],
    remember: ['CNNs learn features from pixels.', 'Use a pre-trained model and fine-tune.', 'Augmentation = free extra data.'],
    mistakes: ['Training on photos that all share one background, so the model learns the background.'],
  },

  nlp: {
    icon: '🗣',
    title: 'Natural language processing',
    summary: 'NLP is about computers working with human language: classifying text, translating, extracting names and answering questions.',
    sections: [
      {
        heading: 'From text to numbers',
        text: 'Text is split into tokens, then turned into numbers. Old methods counted words (bag of words, TF-IDF). Modern methods use embeddings from transformers that capture meaning and context.',
        example: '"I am not happy" and "I am happy" share most words, but mean opposite things. Counting words misses that; context-aware models catch it.',
      },
      {
        heading: 'Common tasks',
        text: 'Sentiment analysis (positive or negative review), named entity recognition (people, places, dates), translation, summarisation, question answering and chatbots.',
      },
    ],
    remember: ['Tokenisation comes first.', 'Context changes meaning.', 'Hindi, Hinglish and other languages need models trained on them.'],
    mistakes: ['Removing words like "not" as stop words in sentiment tasks.'],
  },

  agents: {
    icon: '🕹',
    title: 'AI agents',
    summary: 'An agent is an LLM that works in a loop: it decides a step, uses a tool (search, code, an API), looks at the result, and continues until the task is done.',
    sections: [
      {
        heading: 'The loop',
        text: 'Goal → think about the next step → call a tool → read the result → decide again. The app runs the tools and feeds results back to the model.',
        example: 'An assistant planning a trip: check train times, see the ticket is full, look at buses, compare prices, then book. Each step depends on the last result.',
      },
      {
        heading: 'Tools',
        text: 'A tool is described to the model by name, purpose and input format. The model asks to call it with arguments; your code runs it and returns the output.',
      },
      {
        heading: 'Keeping agents safe',
        text: 'Limit the number of steps and the cost, give the least powerful tools that do the job, log every action, and ask a human before irreversible actions like payments, deletions or sending emails.',
      },
    ],
    remember: ['Agent = model + tools + loop.', 'Clear tool descriptions matter a lot.', 'Human approval for risky actions.'],
    mistakes: ['Giving an agent broad permissions "just in case".'],
  },

  'vector-search': {
    icon: '🔎',
    title: 'Vector search',
    summary: 'Vector search finds the items whose embeddings are closest to a query embedding, so you search by meaning instead of exact words.',
    sections: [
      {
        heading: 'How it works',
        text: 'Store an embedding for each document. At query time, embed the query and find the nearest vectors by cosine similarity or distance.',
        example: 'Searching "cheap places to eat near college" finds a review that says "budget-friendly canteen next to campus", even though no words match.',
      },
      {
        heading: 'Approximate nearest neighbours',
        text: 'Comparing against millions of vectors one by one is slow. Indexes like HNSW find "almost the closest" very fast. Vector databases (FAISS, pgvector, Pinecone) provide this.',
      },
      {
        heading: 'Hybrid search',
        text: 'Keyword search is better for exact terms (error codes, names); vector search is better for meaning. Many systems combine both and then re-rank.',
      },
    ],
    remember: ['Search by meaning.', 'ANN indexes trade a tiny bit of accuracy for big speed.', 'Combine with keyword search for best results.'],
    mistakes: ['Ignoring metadata filters like date or user, and returning someone else\'s documents.'],
  },

  'ml-systems': {
    icon: '🏭',
    title: 'ML systems',
    summary: 'In a real product, the model is a small part. Around it are data pipelines, feature stores, serving, monitoring and feedback loops.',
    sections: [
      {
        heading: 'The pieces',
        text: 'Collect and clean data → build features → train → evaluate → deploy behind an API → monitor → collect new data → retrain. Each step can break independently.',
        example: 'A restaurant is not just the recipe: it needs suppliers, a kitchen, waiters, and customer feedback to keep the food good.',
      },
      {
        heading: 'Online vs batch',
        text: 'Batch: predictions computed ahead of time (tonight\'s recommendations). Online: computed per request in milliseconds (fraud check at payment). Online needs fast models and features.',
      },
      {
        heading: 'Training-serving skew',
        text: 'If features are computed differently in training and in production, the model sees different data than it learnt on, and quietly performs worse. Share the same feature code.',
      },
    ],
    remember: ['Data quality matters more than model choice.', 'Latency and cost are design constraints.', 'Keep training and serving features identical.'],
    mistakes: ['Shipping a model with no monitoring.'],
  },

  mlops: {
    icon: '⚙',
    title: 'MLOps',
    summary: 'MLOps applies DevOps habits to machine learning: versioning, automated pipelines, deployment and monitoring of models.',
    sections: [
      {
        heading: 'Version everything',
        text: 'Code, data, model files, settings and metrics. Then you can reproduce any model and know exactly which data trained the version in production.',
        example: 'A pharmacy records the batch number of every medicine. If something goes wrong, they know exactly which batch to recall.',
      },
      {
        heading: 'Monitoring and drift',
        text: 'The world changes: user behaviour, prices, slang. Data drift (inputs change) and concept drift (the relation between inputs and answers changes) slowly make models worse. Watch input statistics and live accuracy, and retrain when needed.',
      },
      {
        heading: 'Safe deployment',
        text: 'Shadow mode (new model runs silently beside the old), canary releases (small % of users first) and A/B tests catch problems before everyone is affected. Keep the old model ready to roll back.',
      },
    ],
    remember: ['Reproducibility first.', 'Models decay: monitor drift.', 'Roll out gradually.'],
    mistakes: ['A model trained once in a notebook and never updated.'],
  },

  'responsible-ai': {
    icon: '⚖',
    title: 'Responsible AI',
    summary: 'Responsible AI means building systems that are fair, safe, private, transparent and accountable to the people they affect.',
    sections: [
      {
        heading: 'Bias',
        text: 'Models learn patterns in their data, including unfair ones. If past hiring favoured one group, a model trained on it will too. Check performance across groups, not just overall.',
        example: 'A face-unlock that was tested mostly on one skin tone may fail far more often for others: unfair, even if nobody meant it.',
      },
      {
        heading: 'Transparency and privacy',
        text: 'People should know when AI is involved and, for big decisions, why. Collect only the data you need, protect it, and respect laws like India\'s DPDP Act and Europe\'s GDPR.',
      },
      {
        heading: 'Human oversight',
        text: 'For high-stakes decisions (loans, medical, legal, hiring) keep a human in the loop, allow appeals, and document what the model can and cannot do.',
      },
    ],
    remember: ['Test fairness across groups.', 'Minimise and protect personal data.', 'Humans stay accountable.'],
    mistakes: ['Assuming a model is neutral because "it is just maths".'],
  },

  frontiers: {
    icon: '🚀',
    title: 'Frontiers of AI',
    summary: 'The newest directions: models that see, hear and act (multimodal), reason through long problems, use tools, and run on small devices.',
    sections: [
      {
        heading: 'Multimodal models',
        text: 'One model handles text, images, audio and video together: describe a photo, answer questions about a chart, or talk in real time.',
        example: 'Pointing your phone at a broken cycle chain and asking "how do I fix this?", then getting step-by-step help.',
      },
      {
        heading: 'Reasoning and agents',
        text: 'Models that spend more computation thinking before answering do much better on maths and code. Agents combine this with tools to complete multi-step tasks.',
      },
      {
        heading: 'Smaller and cheaper',
        text: 'Distillation (a big model teaches a small one) and quantisation (fewer bits per weight) let capable models run on laptops and phones, which helps privacy and cost.',
      },
    ],
    remember: ['Multimodal, reasoning, agents, on-device.', 'Fundamentals (data, evaluation, safety) still decide success.', 'The field moves fast; learn the ideas, not just the tools.'],
    mistakes: ['Chasing every new model instead of solving a real problem well.'],
  },
};

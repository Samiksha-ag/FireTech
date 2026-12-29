// AI notes, part 2: classic algorithms, training, transformers, neural networks, prompting.
export default {
  regression: {
    icon: '📈',
    title: 'Regression',
    summary: 'Regression predicts a number: house price, temperature tomorrow, marks in an exam. Linear regression fits the best straight line through the data.',
    sections: [
      {
        heading: 'Linear regression',
        text: 'It finds weights so that prediction = w₁x₁ + w₂x₂ + … + b is as close as possible to the real values, usually by minimising the mean squared error.',
        example: 'Predicting a flat\'s rent from its size: plot rent vs square feet, draw the line that fits best, then read the rent for a new size off the line.',
        code: 'from sklearn.linear_model import LinearRegression\nmodel = LinearRegression().fit(X_train, y_train)\nmodel.predict([[850]])   # rent for 850 sq ft',
      },
      {
        heading: 'Logistic regression',
        text: 'Despite the name, it is for classification: it puts the linear score through a sigmoid to give a probability between 0 and 1.',
      },
      {
        heading: 'Overfitting and regularisation',
        text: 'A very wiggly curve can pass through every training point and still predict badly. Regularisation (L1/Lasso, L2/Ridge) adds a penalty for big weights to keep the model simple.',
      },
    ],
    remember: ['Regression → numbers, classification → categories.', 'Logistic regression classifies.', 'Check errors on unseen data.'],
    mistakes: ['Extrapolating far outside the range of the training data.'],
  },

  'decision-trees': {
    icon: '🌳',
    title: 'Decision trees and forests',
    summary: 'A decision tree makes predictions by asking a series of yes/no questions about the features. A random forest averages many trees for better accuracy.',
    sections: [
      {
        heading: 'How a tree decides',
        text: 'At each node it picks the question that best splits the data into purer groups (using Gini impurity or information gain). Leaves give the final answer.',
        example: 'Deciding whether to play cricket: Is it raining? No → Is the ground free? Yes → Are 6+ friends coming? Yes → Play!',
      },
      {
        heading: 'Forests and boosting',
        text: [
          'Random forest: many trees, each trained on a random sample of rows and features; they vote. Much less overfitting than one tree.',
          'Gradient boosting (XGBoost, LightGBM): trees built one after another, each fixing the previous ones\' errors. Often the best choice for table data.',
        ],
      },
    ],
    remember: ['Easy to explain, no scaling needed.', 'A single deep tree overfits.', 'Forests and boosting are strong for tabular data.'],
    mistakes: ['Letting a tree grow until every leaf has one sample.'],
  },

  knn: {
    icon: '👥',
    title: 'K-nearest neighbours',
    summary: 'KNN predicts by looking at the k most similar examples in the training data and taking a vote (or an average).',
    sections: [
      {
        heading: 'How it works',
        text: 'There is no real training: it stores the data. For a new point, it measures distance to all stored points, takes the k nearest, and the majority label wins.',
        example: 'Guessing a new student\'s favourite cricket team by asking the 5 students who live closest to them.',
        code: 'from sklearn.neighbors import KNeighborsClassifier\nknn = KNeighborsClassifier(n_neighbors=5).fit(X_train, y_train)\nknn.predict(X_new)',
      },
      {
        heading: 'Choosing k',
        text: 'Small k follows noise (overfits); big k blurs the boundaries (underfits). Try a few values with validation. Use an odd k for two classes to avoid ties.',
      },
    ],
    remember: ['Scale features first: it is all about distance.', 'Slow at prediction time on big data.', 'Struggles in very high dimensions.'],
    mistakes: ['Forgetting to scale, so one big-number feature decides everything.'],
  },

  clustering: {
    icon: '🫧',
    title: 'Clustering',
    summary: 'Clustering groups similar items without being told the answers. It is unsupervised learning.',
    sections: [
      {
        heading: 'K-means',
        text: '1) Pick k centres at random. 2) Assign each point to its nearest centre. 3) Move each centre to the average of its points. Repeat until nothing changes.',
        example: 'Placing 3 new food stalls in a campus: put them where students gather, then keep adjusting each stall towards the middle of the students it serves.',
        code: 'from sklearn.cluster import KMeans\nkm = KMeans(n_clusters=3, n_init="auto").fit(X)\nkm.labels_       # cluster of each point',
      },
      {
        heading: 'Choosing k and other methods',
        text: 'The elbow method plots error against k and looks for the bend. DBSCAN finds clusters of any shape and marks outliers; hierarchical clustering builds a tree of groups.',
      },
    ],
    remember: ['No labels needed.', 'K-means needs k and likes round clusters.', 'Used for customer segments and anomaly detection.'],
    mistakes: ['Not scaling features.', 'Treating clusters as true categories without checking they make sense.'],
  },

  'loss-functions': {
    icon: '📉',
    title: 'Loss functions',
    summary: 'A loss function measures how wrong the model\'s predictions are. Training means changing the weights to make the loss smaller.',
    sections: [
      {
        heading: 'The common ones',
        text: [
          'Mean squared error (MSE): for regression; squares errors so big misses hurt a lot.',
          'Mean absolute error (MAE): for regression; less sensitive to outliers.',
          'Cross-entropy (log loss): for classification; punishes confident wrong answers heavily.',
        ],
        example: 'A teacher who cuts 1 mark for a small mistake but 10 marks for a confidently wrong answer: that is cross-entropy\'s attitude.',
      },
      {
        heading: 'Loss vs metric',
        text: 'The loss is what the optimiser minimises (it must be smooth to compute gradients). The metric is what humans care about (accuracy, F1). They are related but not the same.',
        code: 'import numpy as np\nmse = np.mean((y_pred - y_true) ** 2)',
      },
    ],
    remember: ['Regression → MSE/MAE; classification → cross-entropy.', 'Training lowers loss on training data; watch validation loss too.'],
    mistakes: ['Using MSE for classification probabilities.'],
  },

  transformers: {
    icon: '🔀',
    title: 'Transformers',
    summary: 'The transformer is the neural network design behind modern LLMs. Its key idea, attention, lets every word look at every other word to understand context.',
    sections: [
      {
        heading: 'Attention',
        text: 'For each token, the model scores how relevant every other token is, then mixes their information according to those scores. In "The bank of the river", attention links "bank" with "river", so it means riverside, not money.',
        example: 'In a group discussion, you pay most attention to the people whose points relate to what you are trying to say.',
      },
      {
        heading: 'Why it took over',
        text: 'Older models (RNNs) read text one word at a time, which is slow and forgets the start of long text. Transformers process all tokens in parallel on GPUs and handle long-range links well.',
      },
      {
        heading: 'Parts',
        text: 'Tokens become embeddings plus position information, then pass through many layers of multi-head attention and feed-forward networks. GPT-style models are decoder-only and predict the next token.',
      },
    ],
    remember: ['Attention = context from every token.', 'Parallel, so it scales with GPUs.', 'Attention cost grows with the square of the sequence length.'],
    mistakes: ['Thinking the model reads words; it reads tokens.'],
  },

  'fine-tuning': {
    icon: '🎛',
    title: 'Fine-tuning',
    summary: 'Fine-tuning takes a model that was already trained on lots of general data and trains it a bit more on your own smaller dataset.',
    sections: [
      {
        heading: 'Transfer learning',
        text: 'The pre-trained model already knows general patterns (language, shapes in images). You only need a little data to teach it your specific task.',
        example: 'A trained chef joining a new restaurant learns the house menu in a week; someone who has never cooked would need years.',
      },
      {
        heading: 'Fine-tune or prompt?',
        text: 'Try prompting and RAG first: cheaper, faster to change. Fine-tune when you need a consistent style or format, a narrow skill, or a smaller cheaper model. Methods like LoRA train only a small set of extra weights.',
      },
    ],
    remember: ['Start from a pre-trained model.', 'Quality of examples beats quantity.', 'Keep a held-out set to check it improved.'],
    mistakes: ['Fine-tuning to add facts that change often (use RAG).', 'Overfitting on a tiny dataset.'],
  },

  'neural-networks': {
    icon: '🧠',
    title: 'Neural networks',
    summary: 'A neural network is layers of simple neurons connected together. With enough layers and data, it can learn very complex patterns like faces, speech and language.',
    sections: [
      {
        heading: 'Layers',
        text: 'An input layer takes the features, hidden layers transform them step by step, and an output layer gives the prediction. "Deep learning" just means many hidden layers.',
        example: 'An assembly line: the first workers spot edges in an image, the next combine edges into shapes, later ones recognise eyes and noses, and the last one says "face".',
      },
      {
        heading: 'Training: forward and backward',
        text: 'Forward pass: compute the prediction and the loss. Backward pass (backpropagation): work out how much each weight contributed to the error, then nudge each weight to reduce it. Repeat over many batches and epochs.',
        code: 'for epoch in range(epochs):\n    for X, y in batches:\n        pred = model(X)\n        loss = loss_fn(pred, y)\n        loss.backward()        # gradients\n        optimizer.step()       # update weights\n        optimizer.zero_grad()',
      },
      {
        heading: 'Avoiding overfitting',
        text: 'Use more data, dropout (randomly switching off neurons during training), weight decay, and early stopping when validation loss stops improving.',
      },
    ],
    remember: ['Backprop computes gradients; the optimiser updates weights.', 'Watch training and validation loss together.', 'Networks need lots of data.'],
    mistakes: ['Training forever while validation loss rises (overfitting).'],
  },

  'gradient-descent': {
    icon: '⛷',
    title: 'Gradient descent',
    summary: 'Gradient descent is how models learn: repeatedly move the weights a small step in the direction that reduces the loss the most.',
    sections: [
      {
        heading: 'The idea',
        text: 'The gradient points uphill (where loss increases fastest). Step the opposite way: w = w − learning_rate × gradient. Repeat until the loss stops falling.',
        example: 'Walking down a hill in thick fog: you cannot see the bottom, so you feel which way the ground slopes down and take a step that way, again and again.',
        code: 'w = 0.0\nfor _ in range(100):\n    grad = 2 * (w - 3)      # derivative of (w - 3)²\n    w -= 0.1 * grad         # w moves towards 3',
      },
      {
        heading: 'Learning rate',
        text: 'Too small: training crawls. Too big: it jumps over the valley and may never settle (or explodes). Adam is a popular optimiser that adapts the step size for each weight.',
      },
      {
        heading: 'Batch, mini-batch, stochastic',
        text: 'Full batch uses all data per step (accurate but slow). Stochastic uses one example (noisy but fast). Mini-batches of 32–256 are the usual middle ground.',
      },
    ],
    remember: ['Step against the gradient.', 'The learning rate is the most important setting.', 'Mini-batches are the standard.'],
    mistakes: ['Learning rate too high, so the loss becomes NaN.'],
  },

  prompting: {
    icon: '✍',
    title: 'Prompting',
    summary: 'A prompt is the instruction you give an LLM. Clear, specific prompts with context and examples get much better answers.',
    sections: [
      {
        heading: 'What a good prompt has',
        text: 'The task, the context the model needs, the audience, the format you want (bullet list, JSON, 100 words), and any rules. Say what to do, not only what to avoid.',
        example: 'Telling a tailor "make a shirt" vs "make a light blue cotton shirt, slim fit, full sleeves, size 40, for an interview". The second one gets what you wanted.',
        code: 'You are helping a first-year student.\nExplain recursion in under 120 words,\nwith one real-life example and one short Python function.\nEnd with one common mistake.',
      },
      {
        heading: 'Techniques',
        text: [
          'Few-shot: show 2–3 examples of input → output.',
          'Ask it to think step by step for reasoning problems.',
          'Give it a document and say "answer only from this text".',
          'Ask for structured output (like JSON) when a program will read it.',
        ],
      },
    ],
    remember: ['Be specific about task, context and format.', 'Examples beat long descriptions.', 'Iterate: read the output and refine.'],
    mistakes: ['Vague one-line prompts for complex tasks.', 'Putting private secrets in prompts.'],
  },
};

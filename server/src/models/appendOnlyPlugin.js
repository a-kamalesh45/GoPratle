function applyAppendOnlyProtection(schema, message = 'Records are append-only') {
  schema.pre('save', function preventEdits() {
    if (!this.isNew) {
      throw new Error(message);
    }
  });

  schema.pre(
    'updateOne',
    { document: true, query: false },
    function preventDocumentUpdate() {
      throw new Error(message);
    },
  );

  schema.pre(
    'deleteOne',
    { document: true, query: false },
    function preventDocumentDelete() {
      throw new Error(message);
    },
  );

  for (const operation of [
    'updateOne',
    'updateMany',
    'findOneAndUpdate',
    'findOneAndReplace',
    'replaceOne',
    'deleteOne',
    'deleteMany',
    'findOneAndDelete',
  ]) {
    schema.pre(operation, function preventQueryMutation() {
      throw new Error(message);
    });
  }

  schema.pre('bulkWrite', function preventBulkMutation() {
    throw new Error(message);
  });
}

module.exports = applyAppendOnlyProtection;

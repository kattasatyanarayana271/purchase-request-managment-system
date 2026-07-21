sap.ui.define([
    "sap/fe/test/JourneyRunner",
	"zprsystem/test/integration/pages/PurchaseRequestsList.gen",
	"zprsystem/test/integration/pages/PurchaseRequestsObjectPage.gen",
	"zprsystem/test/integration/pages/PurchaseItemsObjectPage.gen"
], function (JourneyRunner, PurchaseRequestsListGenerated, PurchaseRequestsObjectPageGenerated, PurchaseItemsObjectPageGenerated) {
    'use strict';

    var runner = new JourneyRunner({
        launchUrl: sap.ui.require.toUrl('zprsystem') + '/test/flp.html#app-preview',
        pages: {
			onThePurchaseRequestsListGenerated: PurchaseRequestsListGenerated,
			onThePurchaseRequestsObjectPageGenerated: PurchaseRequestsObjectPageGenerated,
			onThePurchaseItemsObjectPageGenerated: PurchaseItemsObjectPageGenerated
        },
        async: true
    });

    return runner;
});


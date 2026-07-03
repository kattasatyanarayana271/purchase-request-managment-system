using { db as my} from '../db/schema';

service PurchaseService {

    @odata.draft.enabled
    entity PurchaseRequests as projection on my.PurchaseRequests
    actions {
        action submitRequest();
        action cancelRequest();
        action approveRequest(
            comments : String(500)
        );
        action rejectRequest(
            comments : String(500)
        );
    };
    entity PurchaseItems as projection on my.PurchaseItems;
    entity Attachments as projection on my.Attachments;
    entity Notifications as projection on my.Notifications;
    entity StatusHistories as projection on my.StatusHistories;
}
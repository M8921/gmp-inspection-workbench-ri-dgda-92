import com.healthmarketscience.jackcess.*;
import java.io.File;
public class Dump {
  public static void main(String[] a) throws Exception {
    Database db = new DatabaseBuilder(new File(a[0])).setReadOnly(true).open();
    System.out.println("FORMAT "+db.getFileFormat());
    for (String t : db.getTableNames()) {
      Table tb = db.getTable(t);
      StringBuilder sb=new StringBuilder();
      for (Column c: tb.getColumns()) sb.append(c.getName()).append(":").append(c.getType()).append(", ");
      System.out.println("TABLE "+t+" rows="+tb.getRowCount()+" cols=["+sb+"]");
    }
  }
}

import com.healthmarketscience.jackcess.*;
import java.io.File;
public class Rows {
  public static void main(String[] a) throws Exception {
    Database db = new DatabaseBuilder(new File(a[0])).setReadOnly(true).open();
    int lim=Integer.parseInt(a[2]);
    int n=0;
    for (Row r : db.getTable(a[1])) { if(n++>=lim)break; String s=r.toString(); System.out.println(s.length()>600?s.substring(0,600)+"…":s); }
  }
}
